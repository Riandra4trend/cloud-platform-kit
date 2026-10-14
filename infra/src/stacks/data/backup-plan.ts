import { DATA_CLASSIFICATION } from "@cpk/contracts";
import { Duration, RemovalPolicy, type Stack } from "aws-cdk-lib";
import { BackupPlan, BackupPlanRule, BackupResource, BackupVault } from "aws-cdk-lib/aws-backup";
import { Schedule } from "aws-cdk-lib/aws-events";
import { ManagedPolicy, Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import type { IKey } from "aws-cdk-lib/aws-kms";
import type { DatabaseInstance } from "aws-cdk-lib/aws-rds";
import { backupVaultName, isProduction, recoveryVaultArn, resourcePrefix } from "../../app/naming";
import { classify } from "../../app/tags";
import type { TEnvironmentConfig } from "../../config/environment-config";
import type { TRecovery } from "../../config/schema";
import { ACKNOWLEDGMENT } from "../../messages/policy/acknowledgments";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";
import { acknowledge } from "../../policy/acknowledge";

export type TBackupPlan = {
	vault: BackupVault;
	plan: BackupPlan;
	role: Role;
};

export const BACKUP_SCHEDULE_UTC = { HOUR: "19", MINUTE: "30" } as const;
export const BACKUP_RULE_NAME = "DailyWithRecoveryCopy";
export const BACKUP_SERVICE = "backup.amazonaws.com";
export const BACKUP_MANAGED_POLICY = {
	BACKUP: "service-role/AWSBackupServiceRolePolicyForBackup",
	RESTORES: "service-role/AWSBackupServiceRolePolicyForRestores",
} as const;

const START_WINDOW = Duration.hours(1);
const COMPLETION_WINDOW = Duration.hours(4);

export const createBackupPlan = (
	stack: Stack,
	config: TEnvironmentConfig,
	recovery: TRecovery,
	database: DatabaseInstance,
	dataKey: IKey,
): TBackupPlan => {
	const vault = new BackupVault(stack, "BackupVault", {
		backupVaultName: backupVaultName(config),
		encryptionKey: dataKey,
		removalPolicy: isProduction(config) ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
	});
	classify(vault, DATA_CLASSIFICATION.PERSONAL);
	const role = new Role(stack, "BackupRole", {
		assumedBy: new ServicePrincipal(BACKUP_SERVICE),
		description: RESOURCE_DESCRIPTION.BACKUP_ROLE,
		managedPolicies: [
			ManagedPolicy.fromAwsManagedPolicyName(BACKUP_MANAGED_POLICY.BACKUP),
			ManagedPolicy.fromAwsManagedPolicyName(BACKUP_MANAGED_POLICY.RESTORES),
		],
	});
	acknowledge(role, ACKNOWLEDGMENT.BACKUP_SERVICE_POLICY, ACKNOWLEDGMENT.RESTORE_SERVICE_POLICY);
	const recoveryVault = BackupVault.fromBackupVaultArn(
		stack,
		"RecoveryVaultReference",
		recoveryVaultArn(config, recovery.region),
	);
	const plan = new BackupPlan(stack, "BackupPlan", {
		backupPlanName: `${resourcePrefix(config)}-database`,
		backupVault: vault,
		backupPlanRules: [
			new BackupPlanRule({
				ruleName: BACKUP_RULE_NAME,
				scheduleExpression: Schedule.cron({
					hour: BACKUP_SCHEDULE_UTC.HOUR,
					minute: BACKUP_SCHEDULE_UTC.MINUTE,
				}),
				startWindow: START_WINDOW,
				completionWindow: COMPLETION_WINDOW,
				deleteAfter: Duration.days(config.data.backupRetentionDays),
				copyActions: [
					{ destinationBackupVault: recoveryVault, deleteAfter: Duration.days(recovery.copyRetentionDays) },
				],
			}),
		],
	});
	plan.addSelection("Database", { resources: [BackupResource.fromRdsDatabaseInstance(database)], role });
	return { vault, plan, role };
};
