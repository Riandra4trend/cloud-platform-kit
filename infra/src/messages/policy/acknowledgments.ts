import type { TAcknowledgment } from "../../policy/acknowledge";

export const ACKNOWLEDGMENT = {
	ACCESS_LOGS_POLICY_IN_SECURITY_STACK: {
		id: "Annotation::@aws-cdk/aws-s3:accessLogsPolicyNotAdded",
		reason:
			"The access log bucket is referenced by name; its policy in the security stack already admits server access log delivery from every bucket in this account",
	},
	LOAD_BALANCER_LOGS_S3_MANAGED_KEY: {
		id: "CPK-ENC2",
		reason:
			"Application Load Balancer access logs can only be delivered to a bucket encrypted with S3-managed keys; the bucket stays private, versioned and in the approved region",
	},
	PUBLIC_LOAD_BALANCER_INGRESS: {
		id: "AwsSolutions-EC23",
		reason:
			"The public load balancer must accept HTTPS and the HTTP redirect from any address; AWS WAF managed rules and a per-address rate limit filter that traffic",
	},
	EDGE_LOGS_OUTSIDE_REGION: {
		id: "AwsSolutions-CFR3",
		reason:
			"Standard CloudFront logs carry viewer IP addresses and cannot be delivered to a bucket in ap-southeast-3, so enabling them would move personal data out of the approved region; the distribution serves public static assets only",
	},
	EDGE_GEO_RESTRICTION: {
		id: "AwsSolutions-CFR1",
		reason:
			"The static assets are public and carry no personal data; restricting countries is a business decision recorded per client, not a platform default",
	},
	EDGE_WAF_IN_US_EAST_1: {
		id: "AwsSolutions-CFR2",
		reason:
			"CloudFront serves only public static assets from a private bucket; a CLOUDFRONT-scope web ACL must live in us-east-1, so it is added per client once that region is approved, while the API keeps its regional web ACL",
	},
	EDGE_DEFAULT_CERTIFICATE: {
		id: "AwsSolutions-CFR4",
		reason:
			"Without a custom domain the distribution uses the default cloudfront.net certificate, whose minimum protocol CloudFront fixes; setting edge.certificateArn applies TLSv1.2_2021",
	},
	SECRET_ROTATED_IN_DATA_STACK: {
		id: "AwsSolutions-SMG4",
		reason:
			"Rotation runs every 30 days from the data stack, beside the database whose password it changes, because the rotation function needs that database's subnets and security group",
	},
	BOUNDARY_ACTION_CEILING: {
		id: "AwsSolutions-IAM5[Action::*]",
		reason:
			"A permissions boundary sets a ceiling and grants nothing by itself; its deny statements carry the restrictions on regions, identity escalation and audit tampering",
	},
	BOUNDARY_RESOURCE_CEILING: {
		id: "AwsSolutions-IAM5[Resource::*]",
		reason:
			"A permissions boundary applies to every resource by design; effective access is the intersection with each role's own scoped policy",
	},
	REGISTRY_LOGIN: {
		id: "AwsSolutions-IAM5[Resource::*]",
		reason:
			"ecr:GetAuthorizationToken has no resource-level permissions; pushes and pulls stay limited to the service repository",
	},
	XRAY_SUBMISSION: {
		id: "AwsSolutions-IAM5[Resource::*]",
		reason:
			"X-Ray trace submission and sampling actions have no resource-level permissions; the only other statement is scoped to the metrics log group",
	},
	TASK_SETTINGS_IN_ENVIRONMENT: {
		id: "AwsSolutions-ECS2",
		reason:
			"Only non-secret settings are set directly (environment, log level, port, database name, OpenTelemetry endpoint and service name); database credentials come from Secrets Manager through the secrets property",
	},
	DATABASE_PORT: {
		id: "AwsSolutions-RDS11",
		reason:
			"A non-default port adds no protection here: the database sits in isolated subnets with no internet route and accepts only the service and rotation security groups",
	},
	SINGLE_AZ_OUTSIDE_PRODUCTION: {
		id: "AwsSolutions-RDS3",
		reason:
			"Non-production databases run in one zone to save cost; the environment schema refuses a production profile without Multi-AZ and a test asserts it",
	},
	NO_DELETION_PROTECTION_OUTSIDE_PRODUCTION: {
		id: "AwsSolutions-RDS10",
		reason:
			"Non-production databases can be torn down and are snapshotted on delete; the environment schema refuses a production profile without deletion protection",
	},
	BACKUP_SERVICE_POLICY: {
		id: "AwsSolutions-IAM4[Policy::arn:<AWS::Partition>:iam::aws:policy/service-role/AWSBackupServiceRolePolicyForBackup]",
		reason:
			"AWS Backup documents this service-role policy as what it needs to snapshot the database and copy recovery points; only backup.amazonaws.com can assume the role and the permissions boundary still applies",
	},
	RESTORE_SERVICE_POLICY: {
		id: "AwsSolutions-IAM4[Policy::arn:<AWS::Partition>:iam::aws:policy/service-role/AWSBackupServiceRolePolicyForRestores]",
		reason:
			"Restore drills restore recovery points through AWS Backup with this documented service-role policy; only backup.amazonaws.com can assume the role and the permissions boundary still applies",
	},
} as const satisfies Record<string, TAcknowledgment>;
