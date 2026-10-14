export const SERVICE_NAME = "reference-service";

export const HEALTH_STATUS = { OK: "ok", DRAINING: "draining" } as const;
export type THealthStatus = (typeof HEALTH_STATUS)[keyof typeof HEALTH_STATUS];

export const READINESS_STATUS = { READY: "ready", NOT_READY: "not_ready" } as const;
export type TReadinessStatus = (typeof READINESS_STATUS)[keyof typeof READINESS_STATUS];

export const CHECK_STATUS = { UP: "up", DOWN: "down", SKIPPED: "skipped" } as const;
export type TCheckStatus = (typeof CHECK_STATUS)[keyof typeof CHECK_STATUS];

export const DEPENDENCY = { DATABASE: "database" } as const;
export type TDependency = (typeof DEPENDENCY)[keyof typeof DEPENDENCY];

export const CONSENT_PURPOSE = {
	SERVICE: "service",
	ANALYTICS: "analytics",
	MARKETING: "marketing",
} as const;
export type TConsentPurpose = (typeof CONSENT_PURPOSE)[keyof typeof CONSENT_PURPOSE];
export const CONSENT_PURPOSES = [
	CONSENT_PURPOSE.SERVICE,
	CONSENT_PURPOSE.ANALYTICS,
	CONSENT_PURPOSE.MARKETING,
] as const;

export const CONSENT_CHANNEL = { WEB: "web", MOBILE: "mobile", BRANCH: "branch" } as const;
export const CONSENT_CHANNELS = [
	CONSENT_CHANNEL.WEB,
	CONSENT_CHANNEL.MOBILE,
	CONSENT_CHANNEL.BRANCH,
] as const;

export const SUBJECT_ID_PATTERN = /^subj_[a-z0-9]{8,32}$/;
export const CONSENT_ID_PREFIX = "con_";

export const API_PATH = {
	HEALTH: "/health",
	READY: "/ready",
	CONSENTS: "/v1/consents",
	SUBJECT_CONSENTS: "/v1/consents/:subjectId",
} as const;

export const HEADER = {
	REQUEST_ID: "x-request-id",
	CONTENT_TYPE: "content-type",
} as const;

export const MEDIA_TYPE = { JSON: "application/json" } as const;

export const ROUTE_PARAM = { SUBJECT_ID: "subjectId" } as const;
