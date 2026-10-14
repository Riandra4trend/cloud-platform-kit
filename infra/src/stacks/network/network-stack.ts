import { DATA_CLASSIFICATION, RESOURCE_CATEGORY } from "@cpk/contracts";
import { RemovalPolicy, type Stack } from "aws-cdk-lib";
import {
	FlowLogDestination,
	FlowLogTrafficType,
	GatewayVpcEndpointAwsService,
	IpAddresses,
	SubnetType,
	Vpc,
} from "aws-cdk-lib/aws-ec2";
import { LogGroup } from "aws-cdk-lib/aws-logs";
import type { Construct } from "constructs";
import { isProduction, resourcePrefix } from "../../app/naming";
import { createPlatformStack } from "../../app/stack-props";
import { classify } from "../../app/tags";
import type { TEnvironmentConfig } from "../../config/environment-config";
import type { TSecurityStack } from "../security/security-stack";
import { retentionDays } from "../shared/retention";
import { createInterfaceEndpoints, type TInterfaceEndpoints } from "./endpoints";

export type TNetworkStack = {
	stack: Stack;
	vpc: Vpc;
	endpoints: TInterfaceEndpoints;
	flowLogs: LogGroup;
};

export const SUBNET_GROUP = { PUBLIC: "public", PRIVATE: "private", ISOLATED: "isolated" } as const;

const SUBNET_MASK = { PUBLIC: 24, PRIVATE: 20, ISOLATED: 24 } as const;
const S3_GATEWAY = "S3";

export const createNetworkStack = (
	scope: Construct,
	config: TEnvironmentConfig,
	security: TSecurityStack,
): TNetworkStack => {
	const stack = createPlatformStack(scope, config, RESOURCE_CATEGORY.NETWORK, DATA_CLASSIFICATION.INTERNAL);
	const vpc = new Vpc(stack, "Vpc", {
		vpcName: `${resourcePrefix(config)}-vpc`,
		ipAddresses: IpAddresses.cidr(config.network.cidr),
		availabilityZones: [...config.availabilityZones],
		natGateways: config.network.natGateways,
		restrictDefaultSecurityGroup: true,
		subnetConfiguration: [
			{ name: SUBNET_GROUP.PUBLIC, subnetType: SubnetType.PUBLIC, cidrMask: SUBNET_MASK.PUBLIC },
			{
				name: SUBNET_GROUP.PRIVATE,
				subnetType: SubnetType.PRIVATE_WITH_EGRESS,
				cidrMask: SUBNET_MASK.PRIVATE,
			},
			{
				name: SUBNET_GROUP.ISOLATED,
				subnetType: SubnetType.PRIVATE_ISOLATED,
				cidrMask: SUBNET_MASK.ISOLATED,
			},
		],
		gatewayEndpoints: { [S3_GATEWAY]: { service: GatewayVpcEndpointAwsService.S3 } },
	});
	const flowLogs = new LogGroup(stack, "FlowLogs", {
		logGroupName: `/${resourcePrefix(config)}/vpc/flow-logs`,
		retention: retentionDays(config.network.flowLogRetentionDays),
		encryptionKey: security.opsKey,
		removalPolicy: isProduction(config) ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
	});
	classify(flowLogs, DATA_CLASSIFICATION.PERSONAL);
	vpc.addFlowLog("FlowLog", {
		destination: FlowLogDestination.toCloudWatchLogs(flowLogs),
		trafficType: FlowLogTrafficType.ALL,
	});
	const endpoints = createInterfaceEndpoints(stack, vpc, config);
	return { stack, vpc, endpoints, flowLogs };
};
