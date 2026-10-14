export const RESIDENCY_RULE = {
	REGION_NOT_APPROVED: "CPK-RES1",
	REGION_UNRESOLVED: "CPK-RES2",
	EDGE_ORIGIN_NOT_PUBLIC: "CPK-RES3",
	COPY_OUTSIDE_REGION: "CPK-RES4",
} as const;
export type TResidencyRule = (typeof RESIDENCY_RULE)[keyof typeof RESIDENCY_RULE];

export type TResidencyViolation = {
	rule: TResidencyRule;
	message: string;
};

export type TResidencyPolicy = {
	approvedRegions: ReadonlySet<string>;
};

export const ARN_REGION_INDEX = 3;
export const ARN_PREFIX = "arn:";
