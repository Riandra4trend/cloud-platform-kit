import type { TDataClassification, TResourceCategory } from "@cpk/contracts";
import { Stack } from "aws-cdk-lib";
import type { Construct } from "constructs";
import type { TEnvironmentConfig } from "../config/environment-config";
import { STACK_DESCRIPTION } from "../messages/resources/message";
import { isProduction, STACK_ID, stackName } from "./naming";
import { applyTags, stackTags } from "./tags";

export const createPlatformStack = (
	scope: Construct,
	config: TEnvironmentConfig,
	category: TResourceCategory,
	classification: TDataClassification,
	region: string = config.region,
): Stack => {
	const tags = stackTags(config, classification);
	const stack = new Stack(scope, STACK_ID[category], {
		env: { account: config.account, region },
		stackName: stackName(config, category),
		description: STACK_DESCRIPTION[category],
		terminationProtection: isProduction(config),
		analyticsReporting: false,
		tags,
	});
	applyTags(stack, tags);
	return stack;
};
