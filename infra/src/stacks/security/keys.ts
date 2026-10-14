import { Duration, RemovalPolicy, type Stack } from "aws-cdk-lib";
import { PolicyStatement, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { Key } from "aws-cdk-lib/aws-kms";
import { resourcePrefix } from "../../app/naming";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";
import { auditTrailArn } from "./audit-trail-name";

export type TPlatformKeys = {
	dataKey: Key;
	opsKey: Key;
	auditKey: Key;
};

const KEY_DELETION_WINDOW = Duration.days(30);
const ALL_RESOURCES = "*";

export const KEY_ALIAS = { DATA: "data", OPS: "ops", AUDIT: "audit", RECOVERY: "recovery" } as const;

const SERVICE = {
	CLOUDTRAIL: "cloudtrail.amazonaws.com",
	CLOUDWATCH: "cloudwatch.amazonaws.com",
} as const;

export const createPlatformKey = (
	stack: Stack,
	config: TEnvironmentConfig,
	id: string,
	alias: string,
	description: string,
): Key =>
	new Key(stack, id, {
		alias: `alias/${resourcePrefix(config)}/${alias}`,
		description,
		enableKeyRotation: true,
		pendingWindow: KEY_DELETION_WINDOW,
		removalPolicy: RemovalPolicy.RETAIN,
	});

const allowCloudWatchLogs = (key: Key, stack: Stack): void => {
	key.addToResourcePolicy(
		new PolicyStatement({
			sid: "AllowCloudWatchLogsEncryption",
			principals: [new ServicePrincipal(`logs.${stack.region}.amazonaws.com`)],
			actions: ["kms:Encrypt*", "kms:Decrypt*", "kms:ReEncrypt*", "kms:GenerateDataKey*", "kms:Describe*"],
			resources: [ALL_RESOURCES],
			conditions: {
				ArnLike: {
					"kms:EncryptionContext:aws:logs:arn": `arn:${stack.partition}:logs:${stack.region}:${stack.account}:log-group:*`,
				},
			},
		}),
	);
};

const allowAlarmPublishing = (key: Key, stack: Stack): void => {
	key.addToResourcePolicy(
		new PolicyStatement({
			sid: "AllowCloudWatchAlarmsToEncryptedTopics",
			principals: [new ServicePrincipal(SERVICE.CLOUDWATCH)],
			actions: ["kms:Decrypt", "kms:GenerateDataKey*"],
			resources: [ALL_RESOURCES],
			conditions: { StringEquals: { "aws:SourceAccount": stack.account } },
		}),
	);
};

const allowCloudTrail = (key: Key, stack: Stack, config: TEnvironmentConfig): void => {
	key.addToResourcePolicy(
		new PolicyStatement({
			sid: "AllowCloudTrailEncryption",
			principals: [new ServicePrincipal(SERVICE.CLOUDTRAIL)],
			actions: ["kms:GenerateDataKey*"],
			resources: [ALL_RESOURCES],
			conditions: {
				StringEquals: { "aws:SourceArn": auditTrailArn(stack, config) },
				StringLike: {
					"kms:EncryptionContext:aws:cloudtrail:arn": `arn:${stack.partition}:cloudtrail:*:${stack.account}:trail/*`,
				},
			},
		}),
	);
	key.addToResourcePolicy(
		new PolicyStatement({
			sid: "AllowCloudTrailDescribeKey",
			principals: [new ServicePrincipal(SERVICE.CLOUDTRAIL)],
			actions: ["kms:DescribeKey"],
			resources: [ALL_RESOURCES],
		}),
	);
};

export const createPlatformKeys = (stack: Stack, config: TEnvironmentConfig): TPlatformKeys => {
	const dataKey = createPlatformKey(stack, config, "DataKey", KEY_ALIAS.DATA, RESOURCE_DESCRIPTION.DATA_KEY);
	const opsKey = createPlatformKey(stack, config, "OpsKey", KEY_ALIAS.OPS, RESOURCE_DESCRIPTION.OPS_KEY);
	const auditKey = createPlatformKey(
		stack,
		config,
		"AuditKey",
		KEY_ALIAS.AUDIT,
		RESOURCE_DESCRIPTION.AUDIT_KEY,
	);
	allowCloudWatchLogs(opsKey, stack);
	allowAlarmPublishing(opsKey, stack);
	allowCloudTrail(auditKey, stack, config);
	return { dataKey, opsKey, auditKey };
};
