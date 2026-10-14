import { DATA_CLASSIFICATION, RESOURCE_CATEGORY } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { Stack } from "aws-cdk-lib";
import type { Alarm } from "aws-cdk-lib/aws-cloudwatch";
import { SnsAction } from "aws-cdk-lib/aws-cloudwatch-actions";
import { Topic } from "aws-cdk-lib/aws-sns";
import { EmailSubscription } from "aws-cdk-lib/aws-sns-subscriptions";
import type { Construct } from "constructs";
import { resourcePrefix } from "../../app/naming";
import { createPlatformStack } from "../../app/stack-props";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";
import { createSloAlarms, type TSloAlarms } from "../../slo/slo-alarms";
import type { TComputeStack } from "../compute/compute-stack";
import type { TDataStack } from "../data/data-stack";
import type { TSecurityStack } from "../security/security-stack";
import { sloTarget } from "../shared/slo-target";
import { createDashboard } from "./dashboard";
import { createOperationalAlarms } from "./operational-alarms";

export type TObservabilityStack = {
	stack: Stack;
	topic: Topic;
	slo: TSloAlarms;
	operational: ReadonlyArray<Alarm>;
};

export const createObservabilityStack = (
	scope: Construct,
	config: TEnvironmentConfig,
	compute: TComputeStack,
	data: TDataStack,
	security: TSecurityStack,
): TObservabilityStack => {
	const stack = createPlatformStack(
		scope,
		config,
		RESOURCE_CATEGORY.OBSERVABILITY,
		DATA_CLASSIFICATION.INTERNAL,
	);
	const prefix = resourcePrefix(config);
	const topic = new Topic(stack, "Alerts", {
		topicName: `${prefix}-alerts`,
		displayName: RESOURCE_DESCRIPTION.ALERT_TOPIC,
		masterKey: security.opsKey,
		enforceSSL: true,
	});
	A.forEach(config.observability.alertEmails, (email) => topic.addSubscription(new EmailSubscription(email)));
	const actions = [new SnsAction(topic)];
	const slo = createSloAlarms(stack, {
		namePrefix: prefix,
		target: sloTarget(config),
		errorRatio: compute.errorRatio,
		actions,
	});
	const operational = createOperationalAlarms(stack, config, prefix, compute, data, actions);
	createDashboard(stack, `${prefix}-reference-service`, compute, data, [...slo.composites, ...operational]);
	return { stack, topic, slo, operational };
};
