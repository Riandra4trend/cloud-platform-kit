export const AWS_REGION = {
	JAKARTA: "ap-southeast-3",
	SINGAPORE: "ap-southeast-1",
	N_VIRGINIA: "us-east-1",
} as const;
export type TAwsRegion = (typeof AWS_REGION)[keyof typeof AWS_REGION];

export const PRIMARY_REGION = AWS_REGION.JAKARTA;

export const INDONESIAN_REGIONS: ReadonlySet<string> = new Set<string>([AWS_REGION.JAKARTA]);

export const JAKARTA_AVAILABILITY_ZONES = ["ap-southeast-3a", "ap-southeast-3b", "ap-southeast-3c"] as const;

export const CLOUDFRONT_CERTIFICATE_REGION = AWS_REGION.N_VIRGINIA;
