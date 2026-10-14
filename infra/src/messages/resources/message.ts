import type { TResourceCategory } from "@cpk/contracts";

export const STACK_DESCRIPTION: Readonly<Record<TResourceCategory, string>> = {
	security:
		"Cloud Platform Kit security: customer-managed keys, audit trail, secrets, image registry, permissions boundary and CI identity",
	network: "Cloud Platform Kit network: three-zone VPC, NAT, VPC endpoints and flow logs",
	data: "Cloud Platform Kit data: PostgreSQL with encryption, backups and credential rotation",
	compute: "Cloud Platform Kit compute: Fargate service behind a load balancer with AWS WAF",
	edge: "Cloud Platform Kit edge: CloudFront serving static assets from a private bucket",
	observability: "Cloud Platform Kit observability: SLO burn-rate alarms, operational alarms and dashboard",
	recovery:
		"Cloud Platform Kit recovery: locked, encrypted backup vault in the recovery region for copies of the database backups",
};

export const RESOURCE_DESCRIPTION = {
	DATA_KEY: "Encrypts personal data at rest: the database, its snapshots and its credentials",
	OPS_KEY: "Encrypts operational data: logs, alert topics and container images",
	AUDIT_KEY: "Encrypts the CloudTrail audit log",
	RECOVERY_KEY: "Encrypts database recovery points copied to the recovery region",
	STATIC_ASSETS: "static assets",
	BACKUP_ROLE:
		"Lets AWS Backup snapshot the database, copy recovery points to the recovery region and restore them",
	DATABASE_SECRET: "Administrator credentials for the platform database, rotated by Secrets Manager",
	PERMISSIONS_BOUNDARY: "Ceiling for every role the kit creates: no identity escalation, no audit tampering",
	DEPLOY_ROLE: "Assumed by GitHub Actions through OIDC in the protected deployment environment",
	DIFF_ROLE: "Assumed by GitHub Actions on pull requests; may only read the deployed templates",
	ENDPOINT_SECURITY_GROUP: "HTTPS from inside the VPC to the interface endpoints",
	DATABASE_SECURITY_GROUP: "PostgreSQL from the service tasks and the rotation function only",
	LOAD_BALANCER_SECURITY_GROUP: "HTTPS and the HTTP redirect from the internet to the load balancer",
	SERVICE_SECURITY_GROUP: "Container port from the load balancer only",
	HTTPS_FROM_INTERNET: "HTTPS from the internet, filtered by AWS WAF",
	HTTP_REDIRECT: "HTTP from the internet, answered with a redirect to HTTPS",
	HTTPS_FROM_VPC: "HTTPS from inside the VPC",
	HTTPS_EGRESS: "HTTPS to VPC endpoints, the image registry and external APIs",
	ALERT_TOPIC: "Cloud Platform Kit alerts",
	DASHBOARD_TITLE: "Reference service: SLO, traffic, capacity and database",
} as const;

export const ALARM_DESCRIPTION = {
	DEPLOYMENT_GUARD:
		"Fast-burn short window of the availability SLO. ECS rolls a deployment back while this alarm is in ALARM",
	BURN_WINDOW: "Error ratio over one window of the multi-window, multi-burn-rate SLO alert",
	PAGE: "Page: the error budget is burning fast enough to exhaust it within days",
	TICKET: "Ticket: the error budget is burning faster than the SLO allows over three days",
	DATABASE_CPU: "Database CPU above 80 percent for 15 minutes",
	DATABASE_STORAGE: "Database free storage below 10 percent of the allocated size",
	RUNNING_TASKS: "Fewer running tasks than the configured minimum for 5 minutes",
	UNHEALTHY_TARGETS: "At least one unhealthy target behind the load balancer for 5 minutes",
	LATENCY_P99: "Target response time p99 above 1.5 seconds for 15 minutes",
} as const;
