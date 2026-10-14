import { A } from "@mobily/ts-belt";
import type { Stack } from "aws-cdk-lib";
import {
	type InterfaceVpcEndpoint,
	InterfaceVpcEndpointAwsService,
	Peer,
	Port,
	SecurityGroup,
	SubnetType,
	type Vpc,
} from "aws-cdk-lib/aws-ec2";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";

export const INTERFACE_ENDPOINT = {
	ECR_API: "EcrApi",
	ECR_DOCKER: "EcrDocker",
	SECRETS_MANAGER: "SecretsManager",
	CLOUDWATCH_LOGS: "CloudWatchLogs",
	CLOUDWATCH_MONITORING: "CloudWatchMonitoring",
	XRAY: "XRay",
} as const;
export type TInterfaceEndpoint = (typeof INTERFACE_ENDPOINT)[keyof typeof INTERFACE_ENDPOINT];

const ENDPOINT_SERVICE: Readonly<Record<TInterfaceEndpoint, InterfaceVpcEndpointAwsService>> = {
	[INTERFACE_ENDPOINT.ECR_API]: InterfaceVpcEndpointAwsService.ECR,
	[INTERFACE_ENDPOINT.ECR_DOCKER]: InterfaceVpcEndpointAwsService.ECR_DOCKER,
	[INTERFACE_ENDPOINT.SECRETS_MANAGER]: InterfaceVpcEndpointAwsService.SECRETS_MANAGER,
	[INTERFACE_ENDPOINT.CLOUDWATCH_LOGS]: InterfaceVpcEndpointAwsService.CLOUDWATCH_LOGS,
	[INTERFACE_ENDPOINT.CLOUDWATCH_MONITORING]: InterfaceVpcEndpointAwsService.CLOUDWATCH_MONITORING,
	[INTERFACE_ENDPOINT.XRAY]: InterfaceVpcEndpointAwsService.XRAY,
};

export type TInterfaceEndpoints = Readonly<Record<TInterfaceEndpoint, InterfaceVpcEndpoint>>;

export const createInterfaceEndpoints = (
	stack: Stack,
	vpc: Vpc,
	config: TEnvironmentConfig,
): TInterfaceEndpoints => {
	const securityGroup = new SecurityGroup(stack, "EndpointSecurityGroup", {
		vpc,
		description: RESOURCE_DESCRIPTION.ENDPOINT_SECURITY_GROUP,
		allowAllOutbound: false,
	});
	securityGroup.addIngressRule(
		Peer.ipv4(config.network.cidr),
		Port.tcp(443),
		RESOURCE_DESCRIPTION.HTTPS_FROM_VPC,
	);
	const zones = A.take(config.availabilityZones, config.network.interfaceEndpointAzCount);
	const create = (name: TInterfaceEndpoint): InterfaceVpcEndpoint =>
		vpc.addInterfaceEndpoint(name, {
			service: ENDPOINT_SERVICE[name],
			privateDnsEnabled: true,
			open: false,
			securityGroups: [securityGroup],
			subnets: { subnetType: SubnetType.PRIVATE_WITH_EGRESS, availabilityZones: [...zones] },
		});
	return {
		[INTERFACE_ENDPOINT.ECR_API]: create(INTERFACE_ENDPOINT.ECR_API),
		[INTERFACE_ENDPOINT.ECR_DOCKER]: create(INTERFACE_ENDPOINT.ECR_DOCKER),
		[INTERFACE_ENDPOINT.SECRETS_MANAGER]: create(INTERFACE_ENDPOINT.SECRETS_MANAGER),
		[INTERFACE_ENDPOINT.CLOUDWATCH_LOGS]: create(INTERFACE_ENDPOINT.CLOUDWATCH_LOGS),
		[INTERFACE_ENDPOINT.CLOUDWATCH_MONITORING]: create(INTERFACE_ENDPOINT.CLOUDWATCH_MONITORING),
		[INTERFACE_ENDPOINT.XRAY]: create(INTERFACE_ENDPOINT.XRAY),
	};
};
