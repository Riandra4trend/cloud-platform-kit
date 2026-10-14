import { DATA_CLASSIFICATION } from "@cpk/contracts";
import { Duration, RemovalPolicy, type Stack } from "aws-cdk-lib";
import { Peer, Port, SecurityGroup, SubnetType } from "aws-cdk-lib/aws-ec2";
import {
	type ApplicationListener,
	ApplicationLoadBalancer,
	ApplicationProtocol,
	ListenerCertificate,
} from "aws-cdk-lib/aws-elasticloadbalancingv2";
import {
	BlockPublicAccess,
	Bucket,
	BucketEncryption,
	type IBucket,
	ObjectOwnership,
} from "aws-cdk-lib/aws-s3";
import { isProduction, resourcePrefix } from "../../app/naming";
import { classify } from "../../app/tags";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { ACKNOWLEDGMENT } from "../../messages/policy/acknowledgments";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";
import { acknowledge } from "../../policy/acknowledge";
import type { TNetworkStack } from "../network/network-stack";

export type TLoadBalancer = {
	loadBalancer: ApplicationLoadBalancer;
	https: ApplicationListener;
	securityGroup: SecurityGroup;
	logsBucket: Bucket;
};

const HTTPS_PORT = 443;
const HTTP_PORT = 80;
const IDLE_TIMEOUT = Duration.seconds(60);
const LOG_PREFIX = "alb";
const ACCESS_LOG_PREFIX = "alb-logs/";
const LIFECYCLE_RULE_ID = "expire-load-balancer-logs";

const createLogsBucket = (stack: Stack, config: TEnvironmentConfig, accessLogs: IBucket): Bucket => {
	const bucket = new Bucket(stack, "LoadBalancerLogs", {
		encryption: BucketEncryption.S3_MANAGED,
		blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
		enforceSSL: true,
		versioned: true,
		objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
		serverAccessLogsBucket: accessLogs,
		serverAccessLogsPrefix: ACCESS_LOG_PREFIX,
		lifecycleRules: [{ id: LIFECYCLE_RULE_ID, expiration: Duration.days(config.compute.logRetentionDays) }],
		removalPolicy: RemovalPolicy.RETAIN,
	});
	classify(bucket, DATA_CLASSIFICATION.PERSONAL);
	acknowledge(
		bucket,
		ACKNOWLEDGMENT.LOAD_BALANCER_LOGS_S3_MANAGED_KEY,
		ACKNOWLEDGMENT.ACCESS_LOGS_POLICY_IN_SECURITY_STACK,
	);
	return bucket;
};

export const createLoadBalancer = (
	stack: Stack,
	config: TEnvironmentConfig,
	network: TNetworkStack,
	accessLogs: IBucket,
): TLoadBalancer => {
	const securityGroup = new SecurityGroup(stack, "LoadBalancerSecurityGroup", {
		vpc: network.vpc,
		description: RESOURCE_DESCRIPTION.LOAD_BALANCER_SECURITY_GROUP,
		allowAllOutbound: false,
	});
	securityGroup.addIngressRule(
		Peer.anyIpv4(),
		Port.tcp(HTTPS_PORT),
		RESOURCE_DESCRIPTION.HTTPS_FROM_INTERNET,
	);
	securityGroup.addIngressRule(Peer.anyIpv4(), Port.tcp(HTTP_PORT), RESOURCE_DESCRIPTION.HTTP_REDIRECT);
	acknowledge(securityGroup, ACKNOWLEDGMENT.PUBLIC_LOAD_BALANCER_INGRESS);
	const logsBucket = createLogsBucket(stack, config, accessLogs);
	const loadBalancer = new ApplicationLoadBalancer(stack, "LoadBalancer", {
		loadBalancerName: `${resourcePrefix(config)}-alb`,
		vpc: network.vpc,
		internetFacing: true,
		securityGroup,
		vpcSubnets: { subnetType: SubnetType.PUBLIC },
		dropInvalidHeaderFields: true,
		deletionProtection: isProduction(config),
		http2Enabled: true,
		idleTimeout: IDLE_TIMEOUT,
	});
	loadBalancer.logAccessLogs(logsBucket, LOG_PREFIX);
	const https = loadBalancer.addListener("Https", {
		port: HTTPS_PORT,
		protocol: ApplicationProtocol.HTTPS,
		certificates: [ListenerCertificate.fromArn(config.compute.certificateArn)],
		open: false,
	});
	loadBalancer.addRedirect({
		sourceProtocol: ApplicationProtocol.HTTP,
		sourcePort: HTTP_PORT,
		targetProtocol: ApplicationProtocol.HTTPS,
		targetPort: HTTPS_PORT,
		open: false,
	});
	return { loadBalancer, https, securityGroup, logsBucket };
};
