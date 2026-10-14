export const CONFIG_MESSAGE = {
	AZ_OUTSIDE_REGION: "Every availability zone must belong to the environment's region",
	AZ_DUPLICATE: "The three availability zones must be different",
	PRIMARY_NOT_APPROVED: "The environment's region must be listed in approvedRegions",
	DOMESTIC_OUTSIDE_INDONESIA: "Only an Indonesian region can use the domestic basis",
	TRANSFER_WITHOUT_REFERENCE:
		"A region outside Indonesia needs the reference of the recorded transfer decision under UU PDP",
	CAPACITY_ORDER: "Task counts must satisfy minCapacity <= desiredCount <= maxCapacity",
	FARGATE_MEMORY: "memoryMiB is not a valid Fargate size for the chosen cpu",
	STORAGE_ORDER: "maxAllocatedStorageGiB must be at least allocatedStorageGiB",
	PROD_MULTI_AZ: "Production databases must be Multi-AZ",
	PROD_DELETION_PROTECTION: "Production databases must have deletion protection",
	PROD_NAT_PER_AZ: "Production needs one NAT gateway per availability zone",
	PROD_MIN_TASKS: "Production needs at least two tasks so one task or zone can fail",
	PROD_TRAIL_COMPLIANCE: "Production audit logs must use the COMPLIANCE object lock mode",
	EDGE_CERTIFICATE_REGION: "A CloudFront certificate must be issued in us-east-1",
	LOAD_BALANCER_CERTIFICATE_REGION:
		"The load balancer certificate must be issued in the environment's region",
	EDGE_DOMAINS_NEED_CERTIFICATE: "Custom CloudFront domain names need a certificate",
	RECOVERY_SAME_REGION: "The recovery copy must go to a region other than the environment's own region",
	UNKNOWN_ENVIRONMENT: "No configuration profile matches this environment name",
	INVALID_PROFILE: "The environment profile failed validation",
} as const;
