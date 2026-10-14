import { A } from "@mobily/ts-belt";
import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { GITHUB_OIDC } from "../src/stacks/security/ci-identity";
import { everyEnvironment, rawTemplate, resourcesOfType, stackArtifact, template } from "./support/assembly";

type TStatement = {
	Effect: string;
	Sid?: string;
	Action?: unknown;
	NotAction?: unknown;
	Condition?: unknown;
};

const roleNamed = (suffix: string): Record<string, unknown> | undefined =>
	A.find(resourcesOfType("prod", "security", "AWS::IAM::Role"), (role) =>
		String(role.RoleName).endsWith(suffix),
	) ?? undefined;

describe("security baseline", () => {
	it("records a multi-region, validated CloudTrail trail", () => {
		template("prod", "security").hasResourceProperties("AWS::CloudTrail::Trail", {
			IsMultiRegionTrail: true,
			IncludeGlobalServiceEvents: true,
			EnableLogFileValidation: true,
			IsLogging: true,
		});
	});

	it("locks audit logs in COMPLIANCE mode for a year in production and in GOVERNANCE mode elsewhere", () => {
		template("prod", "security").hasResourceProperties("AWS::S3::Bucket", {
			ObjectLockConfiguration: {
				ObjectLockEnabled: "Enabled",
				Rule: { DefaultRetention: { Mode: "COMPLIANCE", Days: 365 } },
			},
		});
		template("dev", "security").hasResourceProperties("AWS::S3::Bucket", {
			ObjectLockConfiguration: Match.objectLike({
				Rule: { DefaultRetention: { Mode: "GOVERNANCE", Days: 30 } },
			}),
		});
	});

	it("turns GuardDuty on with runtime monitoring where the profile asks for it", () => {
		template("prod", "security").hasResourceProperties("AWS::GuardDuty::Detector", {
			Enable: true,
			Features: Match.arrayWith([Match.objectLike({ Name: "RUNTIME_MONITORING", Status: "ENABLED" })]),
		});
		template("dev", "security").resourceCountIs("AWS::GuardDuty::Detector", 0);
	});

	it("lets CI in only through GitHub OIDC tokens for this repository's protected environment", () => {
		const deploy = roleNamed("-github-deploy");
		const trust = JSON.stringify(deploy?.AssumeRolePolicyDocument);
		expect(trust).toContain("sts:AssumeRoleWithWebIdentity");
		expect(trust).toContain(`"${GITHUB_OIDC.HOST}:aud":"${GITHUB_OIDC.AUDIENCE}"`);
		expect(trust).toContain("repo:example-org/cloud-platform-kit:environment:production");
		const diff = JSON.stringify(roleNamed("-github-diff")?.AssumeRolePolicyDocument);
		expect(diff).toContain("repo:example-org/cloud-platform-kit:pull_request");
	});

	it("creates no IAM users or access keys anywhere", () => {
		A.forEach(everyEnvironment, (environment) => {
			const text = JSON.stringify(rawTemplate(environment, "security"));
			expect(text).not.toContain("AWS::IAM::User");
			expect(text).not.toContain("AWS::IAM::AccessKey");
		});
	});

	it("bounds every role with a policy that denies regions outside the approved list and audit tampering", () => {
		const [boundary] = resourcesOfType("prod", "security", "AWS::IAM::ManagedPolicy");
		const document = boundary?.PolicyDocument as { Statement: ReadonlyArray<TStatement> } | undefined;
		const statements = document?.Statement ?? [];
		const regionDeny = A.find(
			statements,
			(statement) => statement.Sid === "DenyRegionsOutsideTheApprovedList",
		);
		expect(regionDeny?.Effect).toBe("Deny");
		expect(JSON.stringify(regionDeny?.Condition)).toContain('"aws:RequestedRegion":["ap-southeast-3"]');
		const tampering = A.find(statements, (statement) => statement.Sid === "DenyAuditTampering");
		expect(JSON.stringify(tampering?.Action)).toContain("cloudtrail:StopLogging");
	});

	it("keeps the deploy role from writing anything but the service image and assuming CDK bootstrap roles", () => {
		const policies = resourcesOfType("prod", "security", "AWS::IAM::Policy");
		const text = JSON.stringify(policies);
		expect(text).toContain("cdk-hnb659fds-deploy-role-333333333333-ap-southeast-3");
		expect(text).toContain("repository/cloud-platform-kit/prod/reference-service");
		expect(text).not.toContain('"Action":"*"');
	});

	it("deploys before every other stack, which log into its buckets and use its keys and secrets", () => {
		A.forEach(everyEnvironment, (environment) => {
			const security = stackArtifact(environment, "security").id;
			A.forEach(["network", "data", "compute", "edge", "observability"] as const, (category) => {
				const dependencies = A.map(
					stackArtifact(environment, category).dependencies,
					(artifact) => artifact.id,
				);
				expect(dependencies).toContain(security);
			});
		});
	});
});
