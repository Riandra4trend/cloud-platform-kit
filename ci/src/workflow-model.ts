export type TStep = {
	name?: string;
	uses?: string;
	run?: string;
	with?: Record<string, unknown>;
};

export type TJob = {
	"runs-on"?: string;
	uses?: string;
	with?: Record<string, unknown>;
	needs?: string | ReadonlyArray<string>;
	environment?: string | { name?: string };
	permissions?: string | Record<string, string>;
	steps?: ReadonlyArray<TStep>;
};

export type TWorkflow = {
	name?: string;
	on?: unknown;
	permissions?: string | Record<string, string>;
	jobs?: Record<string, TJob>;
};

export type TWorkflowFile = {
	path: string;
	text: string;
	workflow: TWorkflow;
};

export const WORKFLOW_RULE = {
	NO_STORED_KEYS: "CI-KEYS",
	OIDC_PERMISSION: "CI-OIDC",
	DEFAULT_PERMISSIONS: "CI-PERM",
	PINNED_ACTIONS: "CI-PIN",
	NO_DEPLOY_FROM_PULL_REQUESTS: "CI-PR",
	PRODUCTION_APPROVAL: "CI-PROD",
	SCAN_BEFORE_PUSH: "CI-SCAN",
} as const;
export type TWorkflowRule = (typeof WORKFLOW_RULE)[keyof typeof WORKFLOW_RULE];

export type TFinding = {
	rule: TWorkflowRule;
	file: string;
	job: string | null;
	message: string;
};

export const ACTION = {
	AWS_CREDENTIALS: "aws-actions/configure-aws-credentials",
	TRIVY: "aquasecurity/trivy-action",
	BUILD_PUSH: "docker/build-push-action",
} as const;

export const PERMISSION = { ID_TOKEN: "id-token", WRITE: "write", READ: "read", NONE: "none" } as const;
export const TRIGGER = { PULL_REQUEST: "pull_request", PULL_REQUEST_TARGET: "pull_request_target" } as const;
export const PRODUCTION = { STAGE: "Prod", ENVIRONMENT: "production" } as const;
export const LOG_EVENT = {
	CHECK_PASSED: "workflows.check_passed",
	CHECK_FAILED: "workflows.check_failed",
} as const;

export const DEPLOY_COMMAND = /\bcdk\s+deploy\b/;
export const PUSH_COMMAND = /\bdocker\s+push\b/;
