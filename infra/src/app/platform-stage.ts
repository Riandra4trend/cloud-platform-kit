import { A } from "@mobily/ts-belt";
import { type App, Stage } from "aws-cdk-lib";
import { PermissionsBoundary } from "aws-cdk-lib/aws-iam";
import type { TEnvironmentConfig } from "../config/environment-config";
import { createComputeStack, type TComputeStack } from "../stacks/compute/compute-stack";
import { createDataStack, type TDataStack } from "../stacks/data/data-stack";
import { createEdgeStack, type TEdgeStack } from "../stacks/edge/edge-stack";
import { createNetworkStack, type TNetworkStack } from "../stacks/network/network-stack";
import {
	createObservabilityStack,
	type TObservabilityStack,
} from "../stacks/observability/observability-stack";
import { createRecoveryStack, type TRecoveryStack } from "../stacks/recovery/recovery-stack";
import { createSecurityStack, type TSecurityStack } from "../stacks/security/security-stack";
import { STAGE_ID } from "./naming";

export type TPlatformStage = {
	config: TEnvironmentConfig;
	stage: Stage;
	security: TSecurityStack;
	network: TNetworkStack;
	data: TDataStack;
	compute: TComputeStack;
	edge: TEdgeStack;
	observability: TObservabilityStack;
	recovery: TRecoveryStack | null;
};

export const createPlatformStage = (app: App, config: TEnvironmentConfig): TPlatformStage => {
	const stage = new Stage(app, STAGE_ID[config.name], {
		env: { account: config.account, region: config.region },
	});
	const security = createSecurityStack(stage, config);
	const network = createNetworkStack(stage, config, security);
	const recovery = config.recovery === null ? null : createRecoveryStack(stage, config, config.recovery);
	const data = createDataStack(stage, config, network, security, recovery);
	const compute = createComputeStack(stage, config, network, data, security);
	const edge = createEdgeStack(stage, config);
	const observability = createObservabilityStack(stage, config, compute, data, security);
	A.forEach([network.stack, data.stack, compute.stack, edge.stack, observability.stack], (stack) => {
		stack.addStackDependency(security.stack);
	});
	PermissionsBoundary.of(stage).apply(security.permissionsBoundary);
	return { config, stage, security, network, data, compute, edge, observability, recovery };
};
