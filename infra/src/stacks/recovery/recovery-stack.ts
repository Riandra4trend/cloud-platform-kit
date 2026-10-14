import { DATA_CLASSIFICATION, RESOURCE_CATEGORY } from "@cpk/contracts";
import { Duration, RemovalPolicy, type Stack } from "aws-cdk-lib";
import { BackupVault } from "aws-cdk-lib/aws-backup";
import type { Key } from "aws-cdk-lib/aws-kms";
import type { Construct } from "constructs";
import { isProduction, recoveryVaultName } from "../../app/naming";
import { createPlatformStack } from "../../app/stack-props";
import { classify } from "../../app/tags";
import type { TEnvironmentConfig } from "../../config/environment-config";
import type { TRecovery } from "../../config/schema";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";
import { createPlatformKey, KEY_ALIAS } from "../security/keys";

export type TRecoveryStack = {
	stack: Stack;
	key: Key;
	vault: BackupVault;
	recovery: TRecovery;
};

export const createRecoveryStack = (
	scope: Construct,
	config: TEnvironmentConfig,
	recovery: TRecovery,
): TRecoveryStack => {
	const stack = createPlatformStack(
		scope,
		config,
		RESOURCE_CATEGORY.RECOVERY,
		DATA_CLASSIFICATION.PERSONAL,
		recovery.region,
	);
	const key = createPlatformKey(
		stack,
		config,
		"RecoveryKey",
		KEY_ALIAS.RECOVERY,
		RESOURCE_DESCRIPTION.RECOVERY_KEY,
	);
	const vault = new BackupVault(stack, "RecoveryVault", {
		backupVaultName: recoveryVaultName(config),
		encryptionKey: key,
		lockConfiguration: { minRetention: Duration.days(recovery.copyRetentionDays) },
		removalPolicy: isProduction(config) ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
	});
	classify(vault, DATA_CLASSIFICATION.PERSONAL);
	return { stack, key, vault, recovery };
};
