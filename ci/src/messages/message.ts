export const WORKFLOW_MESSAGE = {
	NO_STORED_KEYS:
		"Workflows must not reference stored AWS access keys; assume a role through GitHub OIDC instead",
	OIDC_PERMISSION:
		"A job that configures AWS credentials needs permissions.id-token: write and a role-to-assume",
	DEFAULT_PERMISSIONS: "Declare top-level permissions and keep them read-only; grant write per job",
	PINNED_ACTIONS: "Pin every action to a release tag or a full commit SHA, never a branch",
	NO_DEPLOY_FROM_PULL_REQUESTS:
		"Pull request workflows may diff and test but never deploy, and pull_request_target is not allowed",
	DEPLOY_NEEDS_ENVIRONMENT:
		"A job that runs cdk deploy must run in a GitHub environment so its protection rules apply",
	PRODUCTION_APPROVAL:
		"The production stage must deploy through the protected production environment after staging",
	SCAN_BEFORE_PUSH: "Scan an image with Trivy before any step pushes it",
} as const;
