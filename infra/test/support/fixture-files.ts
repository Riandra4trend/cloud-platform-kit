export const FIXTURE_FILE = {
	ASSEMBLY: "cdk.out",
	LEDGER: "ledger.json",
	ACKNOWLEDGMENTS: "acknowledgments.json",
	DATA: "data",
	MISSING_AWS_CONFIG: "no-aws-config",
} as const;

export const CREDENTIAL_VARIABLES = [
	"AWS_ACCESS_KEY_ID",
	"AWS_SECRET_ACCESS_KEY",
	"AWS_SESSION_TOKEN",
	"AWS_PROFILE",
	"AWS_DEFAULT_PROFILE",
	"AWS_REGION",
	"AWS_DEFAULT_REGION",
] as const;
