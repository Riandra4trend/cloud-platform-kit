import { DATA_CLASSIFICATION, type TWafMode, WAF_MODE } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { ArnFormat, RemovalPolicy, type Stack } from "aws-cdk-lib";
import type { IApplicationLoadBalancer } from "aws-cdk-lib/aws-elasticloadbalancingv2";
import type { IKey } from "aws-cdk-lib/aws-kms";
import { LogGroup } from "aws-cdk-lib/aws-logs";
import { CfnLoggingConfiguration, CfnWebACL, CfnWebACLAssociation } from "aws-cdk-lib/aws-wafv2";
import { match } from "ts-pattern";
import { isProduction, resourcePrefix } from "../../app/naming";
import { classify } from "../../app/tags";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { retentionDays } from "../shared/retention";

export type TWebAcl = {
	webAcl: CfnWebACL;
	association: CfnWebACLAssociation;
	logGroup: LogGroup;
};

export const MANAGED_RULE_GROUPS = [
	"AWSManagedRulesAmazonIpReputationList",
	"AWSManagedRulesCommonRuleSet",
	"AWSManagedRulesKnownBadInputsRuleSet",
	"AWSManagedRulesSQLiRuleSet",
] as const;

export const RATE_RULE_NAME = "rate-limit-per-client-ip";
export const WAF_LOG_GROUP_PREFIX = "aws-waf-logs-";
export const REDACTED_HEADERS = ["authorization", "cookie"] as const;

const AWS_VENDOR = "AWS";
const REGIONAL_SCOPE = "REGIONAL";
const IP_AGGREGATION = "IP";
const PRIORITY_STEP = 10;

const visibility = (metricName: string): CfnWebACL.VisibilityConfigProperty => ({
	cloudWatchMetricsEnabled: true,
	metricName,
	sampledRequestsEnabled: true,
});

const overrideFor = (mode: TWafMode): CfnWebACL.OverrideActionProperty =>
	match(mode)
		.with(WAF_MODE.BLOCK, () => ({ none: {} }))
		.with(WAF_MODE.COUNT, () => ({ count: {} }))
		.exhaustive();

const actionFor = (mode: TWafMode): CfnWebACL.RuleActionProperty =>
	match(mode)
		.with(WAF_MODE.BLOCK, () => ({ block: {} }))
		.with(WAF_MODE.COUNT, () => ({ count: {} }))
		.exhaustive();

const managedRule = (name: string, index: number, mode: TWafMode): CfnWebACL.RuleProperty => ({
	name,
	priority: (index + 1) * PRIORITY_STEP,
	statement: { managedRuleGroupStatement: { vendorName: AWS_VENDOR, name } },
	overrideAction: overrideFor(mode),
	visibilityConfig: visibility(name),
});

const rateRule = (config: TEnvironmentConfig): CfnWebACL.RuleProperty => ({
	name: RATE_RULE_NAME,
	priority: (A.length(MANAGED_RULE_GROUPS) + 1) * PRIORITY_STEP,
	statement: {
		rateBasedStatement: { limit: config.compute.rateLimitPerFiveMinutes, aggregateKeyType: IP_AGGREGATION },
	},
	action: actionFor(config.compute.wafMode),
	visibilityConfig: visibility(RATE_RULE_NAME),
});

export const createWebAcl = (
	stack: Stack,
	config: TEnvironmentConfig,
	loadBalancer: IApplicationLoadBalancer,
	opsKey: IKey,
): TWebAcl => {
	const name = `${resourcePrefix(config)}-alb`;
	const webAcl = new CfnWebACL(stack, "WebAcl", {
		name,
		scope: REGIONAL_SCOPE,
		defaultAction: { allow: {} },
		visibilityConfig: visibility(name),
		rules: [
			...A.mapWithIndex(MANAGED_RULE_GROUPS, (index, group) =>
				managedRule(group, index, config.compute.wafMode),
			),
			rateRule(config),
		],
	});
	const association = new CfnWebACLAssociation(stack, "WebAclAssociation", {
		resourceArn: loadBalancer.loadBalancerArn,
		webAclArn: webAcl.attrArn,
	});
	const logGroupName = `${WAF_LOG_GROUP_PREFIX}${name}`;
	const logGroup = new LogGroup(stack, "WafLogs", {
		logGroupName,
		retention: retentionDays(config.compute.logRetentionDays),
		encryptionKey: opsKey,
		removalPolicy: isProduction(config) ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
	});
	classify(logGroup, DATA_CLASSIFICATION.PERSONAL);
	const logging = new CfnLoggingConfiguration(stack, "WafLogging", {
		resourceArn: webAcl.attrArn,
		logDestinationConfigs: [
			stack.formatArn({
				service: "logs",
				resource: "log-group",
				resourceName: logGroupName,
				arnFormat: ArnFormat.COLON_RESOURCE_NAME,
			}),
		],
		redactedFields: [...A.map(REDACTED_HEADERS, (header) => ({ singleHeader: { Name: header } }))],
	});
	logging.node.addDependency(logGroup);
	return { webAcl, association, logGroup };
};
