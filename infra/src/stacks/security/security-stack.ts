import { DATA_CLASSIFICATION, RESOURCE_CATEGORY } from "@cpk/contracts";
import { RemovalPolicy, type Stack } from "aws-cdk-lib";
import type { Repository } from "aws-cdk-lib/aws-ecr";
import { CfnDetector } from "aws-cdk-lib/aws-guardduty";
import type { ManagedPolicy } from "aws-cdk-lib/aws-iam";
import type { IBucket } from "aws-cdk-lib/aws-s3";
import { Secret } from "aws-cdk-lib/aws-secretsmanager";
import type { Construct } from "constructs";
import { DATABASE_ADMIN_USER, isProduction, resourcePrefix } from "../../app/naming";
import { createPlatformStack } from "../../app/stack-props";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { ACKNOWLEDGMENT } from "../../messages/policy/acknowledgments";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";
import { acknowledge } from "../../policy/acknowledge";
import { createAccessLogsBucket } from "./access-logs";
import { createAuditTrail, type TAuditTrail } from "./audit-trail";
import { createCiIdentity, type TCiIdentity } from "./ci-identity";
import { createPlatformKeys, type TPlatformKeys } from "./keys";
import { createPermissionsBoundary } from "./permissions-boundary";
import { createRepository } from "./registry";

export type TSecurityStack = TPlatformKeys & {
	stack: Stack;
	accessLogsBucket: IBucket;
	audit: TAuditTrail;
	databaseSecret: Secret;
	permissionsBoundary: ManagedPolicy;
	ci: TCiIdentity;
	repository: Repository;
	detector: CfnDetector | null;
};

const PASSWORD_LENGTH = 32;
const PASSWORD_KEY = "password";
const FINDING_FREQUENCY = "FIFTEEN_MINUTES";
const FEATURE_ENABLED = "ENABLED";

export const GUARDDUTY_FEATURE = {
	S3_DATA_EVENTS: "S3_DATA_EVENTS",
	RDS_LOGIN_EVENTS: "RDS_LOGIN_EVENTS",
	RUNTIME_MONITORING: "RUNTIME_MONITORING",
	FARGATE_AGENT: "ECS_FARGATE_AGENT_MANAGEMENT",
} as const;

const createDatabaseSecret = (stack: Stack, config: TEnvironmentConfig, keys: TPlatformKeys): Secret =>
	new Secret(stack, "DatabaseSecret", {
		secretName: `${resourcePrefix(config)}/database/admin`,
		description: RESOURCE_DESCRIPTION.DATABASE_SECRET,
		encryptionKey: keys.dataKey,
		generateSecretString: {
			secretStringTemplate: JSON.stringify({ username: DATABASE_ADMIN_USER }),
			generateStringKey: PASSWORD_KEY,
			excludePunctuation: true,
			passwordLength: PASSWORD_LENGTH,
		},
		removalPolicy: isProduction(config) ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
	});

const createThreatDetection = (stack: Stack, config: TEnvironmentConfig): CfnDetector | null =>
	config.security.guardDuty
		? new CfnDetector(stack, "ThreatDetector", {
				enable: true,
				findingPublishingFrequency: FINDING_FREQUENCY,
				features: [
					{ name: GUARDDUTY_FEATURE.S3_DATA_EVENTS, status: FEATURE_ENABLED },
					{ name: GUARDDUTY_FEATURE.RDS_LOGIN_EVENTS, status: FEATURE_ENABLED },
					{
						name: GUARDDUTY_FEATURE.RUNTIME_MONITORING,
						status: FEATURE_ENABLED,
						additionalConfiguration: [{ name: GUARDDUTY_FEATURE.FARGATE_AGENT, status: FEATURE_ENABLED }],
					},
				],
			})
		: null;

export const createSecurityStack = (scope: Construct, config: TEnvironmentConfig): TSecurityStack => {
	const stack = createPlatformStack(
		scope,
		config,
		RESOURCE_CATEGORY.SECURITY,
		DATA_CLASSIFICATION.CONFIDENTIAL,
	);
	const keys = createPlatformKeys(stack, config);
	const accessLogsBucket = createAccessLogsBucket(stack, config);
	const audit = createAuditTrail(stack, config, keys.auditKey, accessLogsBucket);
	const databaseSecret = createDatabaseSecret(stack, config, keys);
	acknowledge(databaseSecret, ACKNOWLEDGMENT.SECRET_ROTATED_IN_DATA_STACK);
	const permissionsBoundary = createPermissionsBoundary(stack, config);
	acknowledge(
		permissionsBoundary,
		ACKNOWLEDGMENT.BOUNDARY_ACTION_CEILING,
		ACKNOWLEDGMENT.BOUNDARY_RESOURCE_CEILING,
	);
	const repository = createRepository(stack, config, keys.opsKey);
	const ci = createCiIdentity(stack, config);
	acknowledge(ci.deployRole, ACKNOWLEDGMENT.REGISTRY_LOGIN);
	const detector = createThreatDetection(stack, config);
	return {
		...keys,
		stack,
		accessLogsBucket,
		audit,
		databaseSecret,
		permissionsBoundary,
		ci,
		repository,
		detector,
	};
};
