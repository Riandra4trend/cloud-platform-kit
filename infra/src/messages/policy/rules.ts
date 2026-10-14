export const PLATFORM_RULE_TEXT = {
	ENC1: {
		info: "The data store does not declare encryption at rest.",
		explanation:
			"Every bucket, database, log group, topic, secret and repository must state its encryption so a reviewer can see it in the template instead of relying on a service default.",
	},
	ENC2: {
		info: "The resource holds personal or confidential data without a customer-managed KMS key.",
		explanation:
			"Personal and confidential data must be encrypted with a key the platform owns, so access can be audited, rotated and revoked in one place.",
	},
	TAG1: {
		info: "The resource is missing a mandatory tag or carries an unknown value.",
		explanation:
			"Project, Environment, Owner, CostCenter and DataClassification drive cost reports, ownership and the encryption rules, so every taggable resource must carry them.",
	},
	S3P1: {
		info: "The bucket could become public.",
		explanation:
			"Buckets must block every form of public access, may not host a website and may not grant access to everyone; CloudFront reads through origin access control instead.",
	},
	DEL1: {
		info: "A stateful production resource would be deleted with its stack.",
		explanation:
			"In production, databases, buckets, keys, log groups, secrets and repositories must be retained or snapshotted when the stack or the resource is removed.",
	},
	DEL2: {
		info: "A production database or load balancer has no deletion protection.",
		explanation:
			"Deletion protection turns an accidental delete into an explicit two-step change for the resources that carry production traffic and data.",
	},
} as const;

export const RESIDENCY_MESSAGE = {
	REGION_NOT_APPROVED:
		"This resource would be created outside the approved regions for personal data under UU PDP. Approve the region in the environment profile, with the reference of the recorded transfer decision, or move the stack",
	REGION_UNRESOLVED:
		"The stack has no explicit region, so the residency guard cannot prove where this resource will live. Give the stack an explicit env",
	EDGE_ORIGIN_NOT_PUBLIC:
		"CloudFront caches responses in edge locations outside Indonesia, so an origin must be a bucket in the same stack classified as public",
	COPY_OUTSIDE_REGION: "This resource copies or streams data to a destination outside the approved regions",
	COPY_UNVERIFIABLE:
		"This resource copies data to a destination whose region cannot be verified. Reference a destination defined in this app",
} as const;
