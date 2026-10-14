import { DATA_CLASSIFICATION, RESOURCE_CATEGORY } from "@cpk/contracts";
import { Duration, RemovalPolicy, type Stack } from "aws-cdk-lib";
import { InstanceType, SecurityGroup, SubnetType } from "aws-cdk-lib/aws-ec2";
import { Key } from "aws-cdk-lib/aws-kms";
import {
	CaCertificate,
	Credentials,
	DatabaseInstance,
	DatabaseInstanceEngine,
	ParameterGroup,
	PostgresEngineVersion,
	StorageType,
} from "aws-cdk-lib/aws-rds";
import { Secret } from "aws-cdk-lib/aws-secretsmanager";
import type { Construct } from "constructs";
import { DATABASE_NAME, isProduction, resourcePrefix } from "../../app/naming";
import { createPlatformStack } from "../../app/stack-props";
import { classify } from "../../app/tags";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { ACKNOWLEDGMENT } from "../../messages/policy/acknowledgments";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";
import { acknowledge } from "../../policy/acknowledge";
import { INTERFACE_ENDPOINT } from "../network/endpoints";
import type { TNetworkStack } from "../network/network-stack";
import type { TRecoveryStack } from "../recovery/recovery-stack";
import type { TSecurityStack } from "../security/security-stack";
import { createBackupPlan, type TBackupPlan } from "./backup-plan";

export type TDataStack = {
	stack: Stack;
	database: DatabaseInstance;
	securityGroup: SecurityGroup;
	backup: TBackupPlan | null;
};

export const BACKUP_WINDOW_UTC = "18:00-19:00";
export const MAINTENANCE_WINDOW_UTC = "sun:19:30-sun:20:30";
export const ROTATION_INTERVAL = Duration.days(30);

const ENGINE = DatabaseInstanceEngine.postgres({ version: PostgresEngineVersion.VER_17 });

const PARAMETER = {
	FORCE_SSL: "rds.force_ssl",
	PASSWORD_ENCRYPTION: "password_encryption",
} as const;
const PARAMETER_VALUE = { ON: "1", SCRAM: "scram-sha-256" } as const;

export const createDataStack = (
	scope: Construct,
	config: TEnvironmentConfig,
	network: TNetworkStack,
	security: TSecurityStack,
	recovery: TRecoveryStack | null,
): TDataStack => {
	const stack = createPlatformStack(scope, config, RESOURCE_CATEGORY.DATA, DATA_CLASSIFICATION.PERSONAL);
	const securityGroup = new SecurityGroup(stack, "DatabaseSecurityGroup", {
		vpc: network.vpc,
		description: RESOURCE_DESCRIPTION.DATABASE_SECURITY_GROUP,
		allowAllOutbound: false,
	});
	const databaseSecret = Secret.fromSecretAttributes(stack, "DatabaseSecretReference", {
		secretCompleteArn: security.databaseSecret.secretArn,
		encryptionKey: Key.fromKeyArn(stack, "DataKeyReference", security.dataKey.keyArn),
	});
	const parameterGroup = new ParameterGroup(stack, "DatabaseParameters", {
		engine: ENGINE,
		parameters: {
			[PARAMETER.FORCE_SSL]: PARAMETER_VALUE.ON,
			[PARAMETER.PASSWORD_ENCRYPTION]: PARAMETER_VALUE.SCRAM,
		},
	});
	const database = new DatabaseInstance(stack, "Database", {
		instanceIdentifier: `${resourcePrefix(config)}-postgres`,
		engine: ENGINE,
		instanceType: new InstanceType(`${config.data.instanceClass}.${config.data.instanceSize}`),
		vpc: network.vpc,
		vpcSubnets: { subnetType: SubnetType.PRIVATE_ISOLATED },
		securityGroups: [securityGroup],
		credentials: Credentials.fromSecret(databaseSecret),
		databaseName: DATABASE_NAME,
		multiAz: config.data.multiAz,
		deletionProtection: config.data.deletionProtection,
		storageEncrypted: true,
		storageEncryptionKey: security.dataKey,
		storageType: StorageType.GP3,
		allocatedStorage: config.data.allocatedStorageGiB,
		maxAllocatedStorage: config.data.maxAllocatedStorageGiB,
		backupRetention: Duration.days(config.data.backupRetentionDays),
		preferredBackupWindow: BACKUP_WINDOW_UTC,
		preferredMaintenanceWindow: MAINTENANCE_WINDOW_UTC,
		copyTagsToSnapshot: true,
		iamAuthentication: true,
		autoMinorVersionUpgrade: true,
		publiclyAccessible: false,
		caCertificate: CaCertificate.RDS_CA_RSA2048_G1,
		enablePerformanceInsights: config.data.performanceInsights,
		performanceInsightEncryptionKey: config.data.performanceInsights ? security.dataKey : undefined,
		parameterGroup,
		removalPolicy: isProduction(config) ? RemovalPolicy.RETAIN : RemovalPolicy.SNAPSHOT,
	});
	classify(database, DATA_CLASSIFICATION.PERSONAL);
	acknowledge(database, ACKNOWLEDGMENT.DATABASE_PORT);
	if (!config.data.multiAz) {
		acknowledge(database, ACKNOWLEDGMENT.SINGLE_AZ_OUTSIDE_PRODUCTION);
	}
	if (!config.data.deletionProtection) {
		acknowledge(database, ACKNOWLEDGMENT.NO_DELETION_PROTECTION_OUTSIDE_PRODUCTION);
	}
	database.addRotationSingleUser({
		automaticallyAfter: ROTATION_INTERVAL,
		vpcSubnets: { subnetType: SubnetType.PRIVATE_ISOLATED },
		endpoint: network.endpoints[INTERFACE_ENDPOINT.SECRETS_MANAGER],
	});
	const backup =
		recovery === null ? null : createBackupPlan(stack, config, recovery.recovery, database, security.dataKey);
	if (recovery !== null) {
		stack.addStackDependency(recovery.stack);
	}
	return { stack, database, securityGroup, backup };
};
