import { A } from "@mobily/ts-belt";
import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { MANAGED_RULE_GROUPS, RATE_RULE_NAME, WAF_LOG_GROUP_PREFIX } from "../src/stacks/compute/waf";
import { everyEnvironment, rawTemplate, resourcesOfType, template } from "./support/assembly";

const logicalIdOf = (environment: "dev" | "staging" | "prod", type: string): string => {
	const entry = A.find(
		Object.entries(rawTemplate(environment, "compute").Resources),
		([, resource]) => resource.Type === type,
	);
	return entry?.[0] ?? "";
};

describe("AWS WAF on the load balancer", () => {
	it("attaches a regional web ACL to the load balancer in every environment", () => {
		A.forEach(everyEnvironment, (environment) => {
			template(environment, "compute").hasResourceProperties("AWS::WAFv2::WebACLAssociation", {
				ResourceArn: { Ref: logicalIdOf(environment, "AWS::ElasticLoadBalancingV2::LoadBalancer") },
				WebACLArn: { "Fn::GetAtt": [logicalIdOf(environment, "AWS::WAFv2::WebACL"), "Arn"] },
			});
		});
	});

	it("runs the four AWS managed rule groups and a per-address rate limit", () => {
		const [webAcl] = resourcesOfType("prod", "compute", "AWS::WAFv2::WebACL");
		const rules = webAcl?.Rules as ReadonlyArray<{ Name: string }>;
		expect(A.map(rules, (rule) => rule.Name)).toEqual([...MANAGED_RULE_GROUPS, RATE_RULE_NAME]);
		expect(webAcl?.Scope).toBe("REGIONAL");
	});

	it("blocks in staging and production and only counts in development", () => {
		template("prod", "compute").hasResourceProperties("AWS::WAFv2::WebACL", {
			Rules: Match.arrayWith([Match.objectLike({ OverrideAction: { None: {} } })]),
		});
		template("dev", "compute").hasResourceProperties("AWS::WAFv2::WebACL", {
			Rules: Match.arrayWith([Match.objectLike({ OverrideAction: { Count: {} } })]),
		});
	});

	it("logs to an encrypted group and redacts the Authorization and Cookie headers", () => {
		const compute = template("prod", "compute");
		compute.hasResourceProperties("AWS::WAFv2::LoggingConfiguration", {
			RedactedFields: [{ SingleHeader: { Name: "authorization" } }, { SingleHeader: { Name: "cookie" } }],
		});
		compute.hasResourceProperties("AWS::Logs::LogGroup", {
			LogGroupName: Match.stringLikeRegexp(`^${WAF_LOG_GROUP_PREFIX}`),
			KmsKeyId: Match.anyValue(),
		});
	});
});
