import {
	ENVIRONMENT_NAME,
	PRODUCT_SLUG,
	type TEnvironmentName,
	type TResourceCategory,
} from "@cpk/contracts";
import type { TEnvironmentConfig } from "../config/environment-config";

export const STAGE_ID: Readonly<Record<TEnvironmentName, string>> = {
	[ENVIRONMENT_NAME.DEV]: "Dev",
	[ENVIRONMENT_NAME.STAGING]: "Staging",
	[ENVIRONMENT_NAME.PROD]: "Prod",
};

export const STACK_ID: Readonly<Record<TResourceCategory, string>> = {
	security: "Security",
	network: "Network",
	data: "Data",
	compute: "Compute",
	edge: "Edge",
	observability: "Observability",
	recovery: "Recovery",
};

export const SHORT_PRODUCT = "cpk";
export const SERVICE_NAME = "reference-service";
export const DATABASE_NAME = "app";
export const DATABASE_ADMIN_USER = "platform_admin";
export const CONTAINER_PORT = 8080;
export const COLLECTOR_HTTP_PORT = 4318;
export const HEALTH_PATH = "/health";

export const resourcePrefix = (config: TEnvironmentConfig): string => `${SHORT_PRODUCT}-${config.name}`;

export const stackName = (config: TEnvironmentConfig, category: TResourceCategory): string =>
	`${resourcePrefix(config)}-${category}`;

export const accessLogsBucketName = (config: TEnvironmentConfig): string =>
	`${resourcePrefix(config)}-s3-access-logs-${config.account}`;

export const repositoryName = (config: TEnvironmentConfig): string =>
	`${PRODUCT_SLUG}/${config.name}/${SERVICE_NAME}`;

export const BACKUP_PARTITION = "aws";

export const backupVaultName = (config: TEnvironmentConfig): string => `${resourcePrefix(config)}-backup`;

export const recoveryVaultName = (config: TEnvironmentConfig): string => `${resourcePrefix(config)}-recovery`;

export const recoveryVaultArn = (config: TEnvironmentConfig, region: string): string =>
	`arn:${BACKUP_PARTITION}:backup:${region}:${config.account}:backup-vault:${recoveryVaultName(config)}`;

export const isProduction = (config: TEnvironmentConfig): boolean => config.name === ENVIRONMENT_NAME.PROD;
