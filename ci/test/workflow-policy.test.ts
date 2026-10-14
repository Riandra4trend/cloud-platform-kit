import { join } from "node:path";
import { A } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { loadWorkflows, parseWorkflow } from "../src/load-workflows";
import { checkWorkflows } from "../src/rules";
import { type TWorkflowRule, WORKFLOW_RULE } from "../src/workflow-model";

const WORKFLOWS = join(import.meta.dirname, "..", "..", ".github", "workflows");

const rulesBroken = (yaml: string): ReadonlyArray<TWorkflowRule> =>
	A.uniq(A.map(checkWorkflows([parseWorkflow("fixture.yml", yaml)]), (finding) => finding.rule));

const SAFE_HEADER = `
on:
  push:
    branches: [main]
permissions:
  contents: read
`;

describe("workflow policy", () => {
	it("passes every workflow in the repository", () => {
		const files = loadWorkflows(WORKFLOWS);
		expect(A.length(files)).toBeGreaterThanOrEqual(5);
		expect(checkWorkflows(files)).toEqual([]);
	});

	it("rejects stored AWS keys", () => {
		const yaml = `${SAFE_HEADER}
jobs:
  deploy:
    runs-on: ubuntu-24.04
    environment: production
    permissions:
      id-token: write
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: \${{ secrets.AWS_ACCESS_KEY_ID }}
          role-to-assume: arn:aws:iam::333333333333:role/cpk-prod-github-deploy
`;
		expect(rulesBroken(yaml)).toContain(WORKFLOW_RULE.NO_STORED_KEYS);
	});

	it("rejects AWS credentials without an OIDC token permission", () => {
		const yaml = `${SAFE_HEADER}
jobs:
  diff:
    runs-on: ubuntu-24.04
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::333333333333:role/cpk-prod-github-diff
          aws-region: ap-southeast-3
`;
		expect(rulesBroken(yaml)).toEqual([WORKFLOW_RULE.OIDC_PERMISSION]);
	});

	it("rejects missing or writable top-level permissions and unpinned actions", () => {
		const yaml = `
on: push
permissions: write-all
jobs:
  build:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@main
      - uses: actions/setup-node@v4
`;
		expect([...rulesBroken(yaml)].sort()).toEqual(
			[WORKFLOW_RULE.DEFAULT_PERMISSIONS, WORKFLOW_RULE.PINNED_ACTIONS].sort(),
		);
	});

	it("rejects deploying from a pull request and any pull_request_target trigger", () => {
		const fromPullRequest = `
on: pull_request
permissions:
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-24.04
    environment: dev
    steps:
      - run: npx cdk deploy "Dev/*"
`;
		expect(rulesBroken(fromPullRequest)).toEqual([WORKFLOW_RULE.NO_DEPLOY_FROM_PULL_REQUESTS]);
		expect(rulesBroken(fromPullRequest.replace("on: pull_request", "on: pull_request_target"))).toContain(
			WORKFLOW_RULE.NO_DEPLOY_FROM_PULL_REQUESTS,
		);
	});

	it("requires an environment for deploys and the protected production environment after staging", () => {
		const unprotected = `${SAFE_HEADER}
jobs:
  deploy:
    runs-on: ubuntu-24.04
    steps:
      - run: npx cdk deploy "Prod/*"
  production:
    uses: ./.github/workflows/deploy-environment.yml
    with:
      stage: Prod
      github-environment: dev
`;
		const findings = checkWorkflows([parseWorkflow("fixture.yml", unprotected)]);
		expect(A.map(findings, (entry) => `${entry.rule}:${entry.job}`)).toEqual([
			`${WORKFLOW_RULE.PRODUCTION_APPROVAL}:deploy`,
			`${WORKFLOW_RULE.PRODUCTION_APPROVAL}:production`,
		]);
	});

	it("requires a Trivy scan before an image is pushed", () => {
		const yaml = `${SAFE_HEADER}
jobs:
  image:
    runs-on: ubuntu-24.04
    steps:
      - run: docker push 333333333333.dkr.ecr.ap-southeast-3.amazonaws.com/cpk:sha-1
      - uses: aquasecurity/trivy-action@0.28.0
`;
		expect(rulesBroken(yaml)).toEqual([WORKFLOW_RULE.SCAN_BEFORE_PUSH]);
	});
});
