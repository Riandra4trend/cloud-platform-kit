export const ENVIRONMENT_NAME = { DEV: "dev", STAGING: "staging", PROD: "prod" } as const;
export type TEnvironmentName = (typeof ENVIRONMENT_NAME)[keyof typeof ENVIRONMENT_NAME];
export const ENVIRONMENT_NAMES = [
	ENVIRONMENT_NAME.DEV,
	ENVIRONMENT_NAME.STAGING,
	ENVIRONMENT_NAME.PROD,
] as const;

export const DATA_CLASSIFICATION = {
	PUBLIC: "public",
	INTERNAL: "internal",
	CONFIDENTIAL: "confidential",
	PERSONAL: "personal",
} as const;
export type TDataClassification = (typeof DATA_CLASSIFICATION)[keyof typeof DATA_CLASSIFICATION];
export const DATA_CLASSIFICATIONS = [
	DATA_CLASSIFICATION.PUBLIC,
	DATA_CLASSIFICATION.INTERNAL,
	DATA_CLASSIFICATION.CONFIDENTIAL,
	DATA_CLASSIFICATION.PERSONAL,
] as const;

export const RESOURCE_CATEGORY = {
	NETWORK: "network",
	DATA: "data",
	COMPUTE: "compute",
	EDGE: "edge",
	SECURITY: "security",
	OBSERVABILITY: "observability",
	RECOVERY: "recovery",
} as const;
export type TResourceCategory = (typeof RESOURCE_CATEGORY)[keyof typeof RESOURCE_CATEGORY];
export const RESOURCE_CATEGORIES = [
	RESOURCE_CATEGORY.SECURITY,
	RESOURCE_CATEGORY.NETWORK,
	RESOURCE_CATEGORY.DATA,
	RESOURCE_CATEGORY.COMPUTE,
	RESOURCE_CATEGORY.EDGE,
	RESOURCE_CATEGORY.OBSERVABILITY,
	RESOURCE_CATEGORY.RECOVERY,
] as const;

export const CHECK_OUTCOME = {
	PASS: "pass",
	ACKNOWLEDGED: "acknowledged",
	WARNING: "warning",
	FAIL: "fail",
} as const;
export type TCheckOutcome = (typeof CHECK_OUTCOME)[keyof typeof CHECK_OUTCOME];
export const CHECK_OUTCOMES = [
	CHECK_OUTCOME.PASS,
	CHECK_OUTCOME.ACKNOWLEDGED,
	CHECK_OUTCOME.WARNING,
	CHECK_OUTCOME.FAIL,
] as const;

export const RULE_LEVEL = { ERROR: "error", WARNING: "warning" } as const;
export type TRuleLevel = (typeof RULE_LEVEL)[keyof typeof RULE_LEVEL];

export const CHECK_PACK = { AWS_SOLUTIONS: "AwsSolutions", PLATFORM: "CPK" } as const;
export type TCheckPack = (typeof CHECK_PACK)[keyof typeof CHECK_PACK];

export const ALERT_SEVERITY = { PAGE: "page", TICKET: "ticket" } as const;
export type TAlertSeverity = (typeof ALERT_SEVERITY)[keyof typeof ALERT_SEVERITY];

export const WAF_MODE = { COUNT: "count", BLOCK: "block" } as const;
export type TWafMode = (typeof WAF_MODE)[keyof typeof WAF_MODE];

export const REGION_BASIS = { DOMESTIC: "domestic", TRANSFER_APPROVED: "transfer-approved" } as const;
export type TRegionBasis = (typeof REGION_BASIS)[keyof typeof REGION_BASIS];

export const LOCK_MODE = { GOVERNANCE: "GOVERNANCE", COMPLIANCE: "COMPLIANCE" } as const;
export type TLockMode = (typeof LOCK_MODE)[keyof typeof LOCK_MODE];

export const PRICE_FILE_STATUS = {
	MISSING: "missing",
	INCOMPLETE: "incomplete",
	COMPLETE: "complete",
} as const;
export type TPriceFileStatus = (typeof PRICE_FILE_STATUS)[keyof typeof PRICE_FILE_STATUS];
export const PRICE_FILE_STATUSES = [
	PRICE_FILE_STATUS.MISSING,
	PRICE_FILE_STATUS.INCOMPLETE,
	PRICE_FILE_STATUS.COMPLETE,
] as const;
