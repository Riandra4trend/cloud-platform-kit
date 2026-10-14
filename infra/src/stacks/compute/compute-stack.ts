import { DATA_CLASSIFICATION, RESOURCE_CATEGORY } from "@cpk/contracts";
import { Duration, RemovalPolicy, type Stack } from "aws-cdk-lib";
import type { Alarm } from "aws-cdk-lib/aws-cloudwatch";
import { Peer, Port, SecurityGroup, SubnetType } from "aws-cdk-lib/aws-ec2";
import { type IRepository, Repository } from "aws-cdk-lib/aws-ecr";
import {
	AlarmBehavior,
	Cluster,
	ContainerInsights,
	FargateService,
	PropagatedTagSource,
} from "aws-cdk-lib/aws-ecs";
import {
	type ApplicationLoadBalancer,
	ApplicationProtocol,
	type ApplicationTargetGroup,
} from "aws-cdk-lib/aws-elasticloadbalancingv2";
import { Key } from "aws-cdk-lib/aws-kms";
import { LogGroup } from "aws-cdk-lib/aws-logs";
import { Secret } from "aws-cdk-lib/aws-secretsmanager";
import type { Construct } from "constructs";
import {
	CONTAINER_PORT,
	HEALTH_PATH,
	isProduction,
	repositoryName,
	resourcePrefix,
	SERVICE_NAME,
} from "../../app/naming";
import { createPlatformStack } from "../../app/stack-props";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";
import { loadBalancerErrorRatio, type TErrorRatio } from "../../slo/availability-sli";
import { createDeploymentGuard } from "../../slo/slo-alarms";
import type { TDataStack } from "../data/data-stack";
import type { TNetworkStack } from "../network/network-stack";
import { importAccessLogsBucket } from "../security/access-logs";
import type { TSecurityStack } from "../security/security-stack";
import { retentionDays } from "../shared/retention";
import { sloTarget } from "../shared/slo-target";
import { createLoadBalancer } from "./load-balancer";
import { createServiceTask } from "./task-definition";
import { createWebAcl, type TWebAcl } from "./waf";

export type TComputeStack = {
	stack: Stack;
	cluster: Cluster;
	service: FargateService;
	loadBalancer: ApplicationLoadBalancer;
	targetGroup: ApplicationTargetGroup;
	repository: IRepository;
	deploymentGuard: Alarm;
	errorRatio: TErrorRatio;
	webAcl: TWebAcl;
};

const HEALTH_CHECK = {
	INTERVAL: Duration.seconds(15),
	TIMEOUT: Duration.seconds(5),
	HEALTHY: 2,
	UNHEALTHY: 3,
	CODES: "200",
} as const;
const DEREGISTRATION_DELAY = Duration.seconds(30);
const HTTPS_PORT = 443;
const GRACE_PERIOD = Duration.seconds(60);
const SCALE_IN_COOLDOWN = Duration.seconds(300);
const SCALE_OUT_COOLDOWN = Duration.seconds(60);
const MIN_HEALTHY_PERCENT = 100;
const MAX_HEALTHY_PERCENT = 200;

export const createComputeStack = (
	scope: Construct,
	config: TEnvironmentConfig,
	network: TNetworkStack,
	data: TDataStack,
	security: TSecurityStack,
): TComputeStack => {
	const stack = createPlatformStack(scope, config, RESOURCE_CATEGORY.COMPUTE, DATA_CLASSIFICATION.INTERNAL);
	const prefix = resourcePrefix(config);
	const repository = Repository.fromRepositoryName(stack, "ServiceRepository", repositoryName(config));
	const logGroup = new LogGroup(stack, "ServiceLogs", {
		logGroupName: `/${prefix}/${SERVICE_NAME}`,
		retention: retentionDays(config.compute.logRetentionDays),
		encryptionKey: security.opsKey,
		removalPolicy: isProduction(config) ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
	});
	const cluster = new Cluster(stack, "Cluster", {
		clusterName: `${prefix}-cluster`,
		vpc: network.vpc,
		containerInsightsV2: ContainerInsights.ENHANCED,
	});
	const dataKey = Key.fromKeyArn(stack, "DataKeyReference", security.dataKey.keyArn);
	const databaseSecret = Secret.fromSecretAttributes(stack, "DatabaseSecretReference", {
		secretCompleteArn: security.databaseSecret.secretArn,
		encryptionKey: dataKey,
	});
	const serviceTask = createServiceTask(stack, config, {
		repository,
		logGroup,
		databaseSecret,
		dataKey,
		opsKey: security.opsKey,
	});
	const balancer = createLoadBalancer(stack, config, network, importAccessLogsBucket(stack, config));
	const errorRatio = loadBalancerErrorRatio(balancer.loadBalancer);
	const deploymentGuard = createDeploymentGuard(stack, prefix, sloTarget(config), errorRatio);
	const securityGroup = new SecurityGroup(stack, "ServiceSecurityGroup", {
		vpc: network.vpc,
		description: RESOURCE_DESCRIPTION.SERVICE_SECURITY_GROUP,
		allowAllOutbound: false,
	});
	securityGroup.addEgressRule(Peer.anyIpv4(), Port.tcp(HTTPS_PORT), RESOURCE_DESCRIPTION.HTTPS_EGRESS);
	const service = new FargateService(stack, "Service", {
		serviceName: `${prefix}-${SERVICE_NAME}`,
		cluster,
		taskDefinition: serviceTask.task,
		desiredCount: config.compute.desiredCount,
		vpcSubnets: { subnetType: SubnetType.PRIVATE_WITH_EGRESS },
		assignPublicIp: false,
		securityGroups: [securityGroup],
		circuitBreaker: { enable: true, rollback: true },
		deploymentAlarms: { alarmNames: [deploymentGuard.alarmName], behavior: AlarmBehavior.ROLLBACK_ON_ALARM },
		minHealthyPercent: MIN_HEALTHY_PERCENT,
		maxHealthyPercent: MAX_HEALTHY_PERCENT,
		healthCheckGracePeriod: GRACE_PERIOD,
		propagateTags: PropagatedTagSource.SERVICE,
		enableExecuteCommand: false,
	});
	const targetGroup = balancer.https.addTargets("Service", {
		port: CONTAINER_PORT,
		protocol: ApplicationProtocol.HTTP,
		targets: [service],
		deregistrationDelay: DEREGISTRATION_DELAY,
		healthCheck: {
			path: HEALTH_PATH,
			healthyHttpCodes: HEALTH_CHECK.CODES,
			interval: HEALTH_CHECK.INTERVAL,
			timeout: HEALTH_CHECK.TIMEOUT,
			healthyThresholdCount: HEALTH_CHECK.HEALTHY,
			unhealthyThresholdCount: HEALTH_CHECK.UNHEALTHY,
		},
	});
	service.connections.allowToDefaultPort(data.database);
	stack.addStackDependency(data.stack);
	const scaling = service.autoScaleTaskCount({
		minCapacity: config.compute.minCapacity,
		maxCapacity: config.compute.maxCapacity,
	});
	scaling.scaleOnCpuUtilization("CpuScaling", {
		targetUtilizationPercent: config.compute.cpuTargetPercent,
		scaleInCooldown: SCALE_IN_COOLDOWN,
		scaleOutCooldown: SCALE_OUT_COOLDOWN,
	});
	scaling.scaleOnRequestCount("RequestScaling", {
		requestsPerTarget: config.compute.requestsPerTarget,
		targetGroup,
		scaleInCooldown: SCALE_IN_COOLDOWN,
		scaleOutCooldown: SCALE_OUT_COOLDOWN,
	});
	const webAcl = createWebAcl(stack, config, balancer.loadBalancer, security.opsKey);
	return {
		stack,
		cluster,
		service,
		loadBalancer: balancer.loadBalancer,
		targetGroup,
		repository,
		deploymentGuard,
		errorRatio,
		webAcl,
	};
};
