import { A, D, G } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import { WORKFLOW_MESSAGE } from "./messages/message";
import {
	ACTION,
	DEPLOY_COMMAND,
	PERMISSION,
	PRODUCTION,
	PUSH_COMMAND,
	type TFinding,
	type TJob,
	TRIGGER,
	type TStep,
	type TWorkflowFile,
	type TWorkflowRule,
	WORKFLOW_RULE,
} from "./workflow-model";

const STORED_KEYS =
	/aws-access-key-id|aws-secret-access-key|AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|secrets\.AWS_/;
const PINNED = /^[\w.-]+\/[\w./-]+@(?:v\d+(?:\.\d+){0,2}|\d+\.\d+\.\d+|[0-9a-f]{40})$/;
const LOCAL_WORKFLOW = "./";
const ROLE_INPUT = "role-to-assume";
const STAGE_INPUT = "stage";
const ENVIRONMENT_INPUT = "github-environment";
const PUSH_INPUT = "push";

const finding = (
	rule: TWorkflowRule,
	file: TWorkflowFile,
	job: string | null,
	message: string,
): TFinding => ({
	rule,
	file: file.path,
	job,
	message,
});

const jobsOf = (file: TWorkflowFile): ReadonlyArray<readonly [string, TJob]> =>
	D.toPairs(file.workflow.jobs ?? {});
const stepsOf = (job: TJob): ReadonlyArray<TStep> => job.steps ?? [];
const usesAction = (step: TStep, action: string): boolean => step.uses?.startsWith(`${action}@`) === true;
const runs = (step: TStep, command: RegExp): boolean => G.isString(step.run) && command.test(step.run);
const deploys = (job: TJob): boolean => A.some(stepsOf(job), (step) => runs(step, DEPLOY_COMMAND));

const triggers = (file: TWorkflowFile): ReadonlyArray<string> =>
	match(file.workflow.on)
		.when(G.isString, (on) => [on])
		.when(G.isArray, (on) => on as ReadonlyArray<string>)
		.when(G.isObject, (on) => D.keys(on as Record<string, unknown>))
		.otherwise(() => []);

export const storedKeys = (file: TWorkflowFile): ReadonlyArray<TFinding> =>
	STORED_KEYS.test(file.text)
		? [finding(WORKFLOW_RULE.NO_STORED_KEYS, file, null, WORKFLOW_MESSAGE.NO_STORED_KEYS)]
		: [];

export const oidcPermission = (file: TWorkflowFile): ReadonlyArray<TFinding> =>
	A.filterMap(jobsOf(file), ([name, job]) => {
		const credentialSteps = A.filter(stepsOf(job), (step) => usesAction(step, ACTION.AWS_CREDENTIALS));
		const tokenGranted =
			G.isObject(job.permissions) && job.permissions[PERMISSION.ID_TOKEN] === PERMISSION.WRITE;
		const rolesAssumed = A.every(credentialSteps, (step) => step.with?.[ROLE_INPUT] !== undefined);
		return A.isEmpty(credentialSteps) || (tokenGranted && rolesAssumed)
			? undefined
			: finding(WORKFLOW_RULE.OIDC_PERMISSION, file, name, WORKFLOW_MESSAGE.OIDC_PERMISSION);
	});

export const defaultPermissions = (file: TWorkflowFile): ReadonlyArray<TFinding> => {
	const permissions = file.workflow.permissions;
	const readOnly =
		G.isObject(permissions) &&
		A.every(D.values(permissions), (level) => level === PERMISSION.READ || level === PERMISSION.NONE);
	return readOnly
		? []
		: [finding(WORKFLOW_RULE.DEFAULT_PERMISSIONS, file, null, WORKFLOW_MESSAGE.DEFAULT_PERMISSIONS)];
};

export const pinnedActions = (file: TWorkflowFile): ReadonlyArray<TFinding> =>
	A.flat(
		A.map(jobsOf(file), ([name, job]) =>
			A.filterMap([job.uses, ...A.map(stepsOf(job), (step) => step.uses)], (uses) =>
				uses === undefined || uses.startsWith(LOCAL_WORKFLOW) || PINNED.test(uses)
					? undefined
					: finding(WORKFLOW_RULE.PINNED_ACTIONS, file, name, `${WORKFLOW_MESSAGE.PINNED_ACTIONS}: ${uses}`),
			),
		),
	);

export const noDeployFromPullRequests = (file: TWorkflowFile): ReadonlyArray<TFinding> => {
	const on = triggers(file);
	const fromPullRequest = A.includes(on, TRIGGER.PULL_REQUEST) || A.includes(on, TRIGGER.PULL_REQUEST_TARGET);
	const deploying = A.some(
		jobsOf(file),
		([, job]) => deploys(job) || job.uses?.startsWith(LOCAL_WORKFLOW) === true,
	);
	return A.includes(on, TRIGGER.PULL_REQUEST_TARGET) || (fromPullRequest && deploying)
		? [
				finding(
					WORKFLOW_RULE.NO_DEPLOY_FROM_PULL_REQUESTS,
					file,
					null,
					WORKFLOW_MESSAGE.NO_DEPLOY_FROM_PULL_REQUESTS,
				),
			]
		: [];
};

export const productionApproval = (file: TWorkflowFile): ReadonlyArray<TFinding> =>
	A.filterMap(jobsOf(file), ([name, job]) => {
		const withoutEnvironment = deploys(job) && job.environment === undefined;
		const production = job.with?.[STAGE_INPUT] === PRODUCTION.STAGE;
		const needs = G.isString(job.needs) ? [job.needs] : (job.needs ?? []);
		const unprotected =
			production && (job.with?.[ENVIRONMENT_INPUT] !== PRODUCTION.ENVIRONMENT || A.isEmpty(needs));
		return match({ withoutEnvironment, unprotected })
			.with({ withoutEnvironment: true }, () =>
				finding(WORKFLOW_RULE.PRODUCTION_APPROVAL, file, name, WORKFLOW_MESSAGE.DEPLOY_NEEDS_ENVIRONMENT),
			)
			.with({ unprotected: true }, () =>
				finding(WORKFLOW_RULE.PRODUCTION_APPROVAL, file, name, WORKFLOW_MESSAGE.PRODUCTION_APPROVAL),
			)
			.otherwise(() => undefined);
	});

const pushes = (step: TStep): boolean =>
	runs(step, PUSH_COMMAND) || (usesAction(step, ACTION.BUILD_PUSH) && step.with?.[PUSH_INPUT] === true);

export const scanBeforePush = (file: TWorkflowFile): ReadonlyArray<TFinding> =>
	A.filterMap(jobsOf(file), ([name, job]) => {
		const steps = stepsOf(job);
		const firstPush = A.getIndexBy(steps, pushes) ?? undefined;
		const firstScan = A.getIndexBy(steps, (step) => usesAction(step, ACTION.TRIVY)) ?? undefined;
		const unscanned = firstPush !== undefined && (firstScan === undefined || firstScan > firstPush);
		return unscanned
			? finding(WORKFLOW_RULE.SCAN_BEFORE_PUSH, file, name, WORKFLOW_MESSAGE.SCAN_BEFORE_PUSH)
			: undefined;
	});

export const WORKFLOW_RULES = [
	storedKeys,
	oidcPermission,
	defaultPermissions,
	pinnedActions,
	noDeployFromPullRequests,
	productionApproval,
	scanBeforePush,
] as const;

export const checkWorkflows = (files: ReadonlyArray<TWorkflowFile>): ReadonlyArray<TFinding> =>
	A.flat(A.map(files, (file) => A.flat(A.map(WORKFLOW_RULES, (rule) => rule(file)))));
