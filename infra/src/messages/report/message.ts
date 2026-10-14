import { ENVIRONMENT_NAME, type TEnvironmentName } from "@cpk/contracts";

export const ENVIRONMENT_LABEL: Readonly<Record<TEnvironmentName, string>> = {
	[ENVIRONMENT_NAME.DEV]: "Development",
	[ENVIRONMENT_NAME.STAGING]: "Staging",
	[ENVIRONMENT_NAME.PROD]: "Production",
};

export const REPORT_MESSAGE = {
	STALE_ACKNOWLEDGMENTS: "Some acknowledgments no longer suppress any finding; remove them",
	REPORT_INVALID: "The platform report failed its own schema",
} as const;
