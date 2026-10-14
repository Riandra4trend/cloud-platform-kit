import type { Stack } from "aws-cdk-lib";
import { resourcePrefix } from "../../app/naming";
import type { TEnvironmentConfig } from "../../config/environment-config";

export const auditTrailName = (config: TEnvironmentConfig): string => `${resourcePrefix(config)}-audit`;

export const auditTrailArn = (stack: Stack, config: TEnvironmentConfig): string =>
	`arn:${stack.partition}:cloudtrail:${stack.region}:${stack.account}:trail/${auditTrailName(config)}`;
