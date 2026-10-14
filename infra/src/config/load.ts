import { ENVIRONMENT_NAMES, type TEnvironmentName } from "@cpk/contracts";
import { A, D } from "@mobily/ts-belt";
import { CONFIG_MESSAGE } from "../messages/config/message";
import { EInfraError, INFRA_ERROR_CODE } from "../platform/errors";
import {
	environmentConfigSchema,
	type TEnvironmentConfig,
	type TEnvironmentInput,
} from "./environment-config";
import { DEV_PROFILE } from "./profiles/dev";
import { PROD_PROFILE } from "./profiles/prod";
import { RECOVERY_COPY_RETENTION_DAYS, withRecovery } from "./profiles/recovery";
import { STAGING_PROFILE } from "./profiles/staging";

export const PROFILES: Readonly<Record<TEnvironmentName, TEnvironmentInput>> = {
	dev: DEV_PROFILE,
	staging: STAGING_PROFILE,
	prod: PROD_PROFILE,
};

export const CONFIG_ENV = {
	STAGES: "CPK_STAGES",
	IMAGE_TAG: "CPK_IMAGE_TAG",
	ACCOUNT_PREFIX: "CPK_ACCOUNT_",
	CERTIFICATE_PREFIX: "CPK_CERTIFICATE_",
	RECOVERY_REGION_PREFIX: "CPK_RECOVERY_REGION_",
	RECOVERY_REFERENCE_PREFIX: "CPK_RECOVERY_REFERENCE_",
} as const;

type TEnv = Readonly<Record<string, string | undefined>>;

const LIST_SEPARATOR = ",";

export const accountVariable = (name: TEnvironmentName): string =>
	`${CONFIG_ENV.ACCOUNT_PREFIX}${name.toUpperCase()}`;

export const certificateVariable = (name: TEnvironmentName): string =>
	`${CONFIG_ENV.CERTIFICATE_PREFIX}${name.toUpperCase()}`;

export const recoveryRegionVariable = (name: TEnvironmentName): string =>
	`${CONFIG_ENV.RECOVERY_REGION_PREFIX}${name.toUpperCase()}`;

export const recoveryReferenceVariable = (name: TEnvironmentName): string =>
	`${CONFIG_ENV.RECOVERY_REFERENCE_PREFIX}${name.toUpperCase()}`;

export const parseEnvironment = (input: TEnvironmentInput): TEnvironmentConfig => {
	const result = environmentConfigSchema.safeParse(input);
	if (result.success) {
		return result.data;
	}
	throw new EInfraError(
		INFRA_ERROR_CODE.INVALID_CONFIG,
		CONFIG_MESSAGE.INVALID_PROFILE,
		A.map(result.error.issues, (issue) => ({
			path: A.join(A.map(issue.path, String), "."),
			message: issue.message,
		})),
	);
};

const present = (value: string | undefined): string | undefined =>
	value === undefined || value.trim() === "" ? undefined : value.trim();

const withRecoveryOverride = (input: TEnvironmentInput, env: TEnv): TEnvironmentInput => {
	const region = present(env[recoveryRegionVariable(input.name)]);
	return region === undefined
		? input
		: withRecovery(
				input,
				{ region, copyRetentionDays: RECOVERY_COPY_RETENTION_DAYS },
				present(env[recoveryReferenceVariable(input.name)]) ?? null,
			);
};

export const withOverrides = (input: TEnvironmentInput, env: TEnv): TEnvironmentInput =>
	withRecoveryOverride(
		{
			...input,
			account: present(env[accountVariable(input.name)]) ?? input.account,
			compute: {
				...input.compute,
				imageTag: present(env[CONFIG_ENV.IMAGE_TAG]) ?? input.compute.imageTag,
				certificateArn: present(env[certificateVariable(input.name)]) ?? input.compute.certificateArn,
			},
		},
		env,
	);

const isEnvironmentName = (value: string): value is TEnvironmentName =>
	A.includes(ENVIRONMENT_NAMES as ReadonlyArray<string>, value);

export const selectedEnvironments = (env: TEnv): ReadonlyArray<TEnvironmentName> => {
	const requested = env[CONFIG_ENV.STAGES];
	if (requested === undefined || requested.trim() === "") {
		return ENVIRONMENT_NAMES;
	}
	const names = A.map(requested.split(LIST_SEPARATOR), (name) => name.trim());
	const unknown = A.reject(names, isEnvironmentName);
	if (!A.isEmpty(unknown)) {
		throw new EInfraError(INFRA_ERROR_CODE.UNKNOWN_ENVIRONMENT, CONFIG_MESSAGE.UNKNOWN_ENVIRONMENT, [
			{ path: CONFIG_ENV.STAGES, message: A.join(unknown, LIST_SEPARATOR) },
		]);
	}
	return A.filter(ENVIRONMENT_NAMES, (name) => A.includes(names, name));
};

export const loadEnvironments = (env: TEnv): ReadonlyArray<TEnvironmentConfig> =>
	A.map(selectedEnvironments(env), (name) =>
		parseEnvironment(withOverrides(D.getUnsafe(PROFILES, name), env)),
	);
