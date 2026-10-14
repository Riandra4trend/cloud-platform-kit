export const SLO_ERROR_CODE = "invalid_slo" as const;

export class ESloError extends Error {
	readonly code = SLO_ERROR_CODE;
	readonly value: string;

	constructor(message: string, value: string) {
		super(message);
		this.name = new.target.name;
		this.value = value;
	}
}
