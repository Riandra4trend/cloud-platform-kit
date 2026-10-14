export const SHELL_MESSAGE = {
	PRODUCT: "Cloud Platform Kit",
	SUBTITLE: "Platform scorecard",
	ENVIRONMENT: "Environment",
	REGION_NAME: "Asia Pacific (Jakarta)",
	ACCOUNT: "Account",
	SYNTHESIZED: "Synthesized",
	VERSION: "Version",
	TOOLCHAIN: "Toolchain",
	VERSION_PREFIX: "v",
	CDK_LIBRARY: "aws-cdk-lib",
	CDK_NAG: "cdk-nag",
	NAVIGATION: "Sections",
	SKIP_TO_CONTENT: "Skip to content",
	SOURCE_NOTE: "Every figure on this page is read from the CloudFormation templates that cdk synth produced.",
} as const;

export const NAV_LABEL = {
	overview: "Overview",
	architecture: "Architecture",
	policy: "Policy checks",
	resources: "Resources",
	slo: "SLO alarms",
	environments: "Environments",
	cost: "Cost model",
} as const;

export const ENVIRONMENT_SHORT_LABEL = {
	dev: "Dev",
	staging: "Staging",
	prod: "Prod",
} as const;
