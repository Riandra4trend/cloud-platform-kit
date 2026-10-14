export const INFRA_ERROR_CODE = {
	INVALID_CONFIG: "invalid_config",
	UNKNOWN_ENVIRONMENT: "unknown_environment",
	SYNTHESIS_FAILED: "synthesis_failed",
	REPORT_INVALID: "report_invalid",
	PRICE_FILE_INVALID: "price_file_invalid",
} as const;
export type TInfraErrorCode = (typeof INFRA_ERROR_CODE)[keyof typeof INFRA_ERROR_CODE];

export type TIssue = {
	path: string;
	message: string;
};

export class EInfraError extends Error {
	readonly code: TInfraErrorCode;
	readonly issues: ReadonlyArray<TIssue>;

	constructor(code: TInfraErrorCode, message: string, issues: ReadonlyArray<TIssue> = []) {
		super(message);
		this.name = new.target.name;
		this.code = code;
		this.issues = issues;
	}
}

export const isInfraError = (value: unknown): value is EInfraError => value instanceof EInfraError;
