import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ENVIRONMENT_NAMES } from "@cpk/contracts";
import { A, D } from "@mobily/ts-belt";
import { CURRENTLY_RECOMMENDED_FLAGS } from "aws-cdk-lib/cx-api";
import { describe, expect, it } from "vitest";
import { CDK_CONTEXT } from "../src/app/context";
import { AWS_REGION } from "../src/config/regions";
import { assembly, everyCategory, rawTemplate, stackArtifact } from "./support/assembly";
import { CREDENTIAL_VARIABLES } from "./support/fixture-files";

const FLAG = {
	CROSS_STACK: "@aws-cdk/core:defaultCrossStackReferences",
	METADATA: "@aws-cdk/core:enableAdditionalMetadataCollection",
} as const;
const OVERRIDDEN_FLAGS = [FLAG.CROSS_STACK, FLAG.METADATA];

describe("offline synthesis", () => {
	it("synthesizes every environment with no AWS credential variables in the process", () => {
		A.forEach(CREDENTIAL_VARIABLES, (name) => {
			expect(process.env[name]).toBeUndefined();
		});
		expect(assembly().stacksRecursively).toHaveLength(ENVIRONMENT_NAMES.length * everyCategory.length);
	});

	it("needs no context lookups, so the CLI never has to call AWS", () => {
		const manifest = JSON.parse(readFileSync(join(assembly().directory, "manifest.json"), "utf8")) as {
			missing?: ReadonlyArray<unknown>;
		};
		expect(manifest.missing ?? []).toEqual([]);
		A.forEach(assembly().nestedAssemblies, (nested) => {
			expect(nested.nestedAssembly.manifest.missing ?? []).toEqual([]);
		});
	});

	it("gives every stack an explicit account and the Jakarta region", () => {
		A.forEach(assembly().stacksRecursively, (stack) => {
			expect(stack.environment.region).toBe(AWS_REGION.JAKARTA);
			expect(stack.environment.account).toMatch(/^\d{12}$/);
		});
	});

	it("pins explicit availability zones instead of looking them up", () => {
		A.forEach(ENVIRONMENT_NAMES, (environment) => {
			const subnets = A.filter(
				D.values(rawTemplate(environment, "network").Resources),
				(resource) => resource.Type === "AWS::EC2::Subnet",
			);
			const zones = new Set(A.map(subnets, (subnet) => subnet.Properties?.AvailabilityZone));
			expect([...zones].sort()).toEqual(["ap-southeast-3a", "ap-southeast-3b", "ap-southeast-3c"]);
		});
	});

	it("turns termination protection on for production stacks only", () => {
		A.forEach(everyCategory, (category) => {
			expect(stackArtifact("prod", category).terminationProtection).toBe(true);
			expect(stackArtifact("dev", category).terminationProtection).not.toBe(true);
		});
	});

	it("pins the recommended feature flags of the installed CDK in cdk.json, with two documented overrides", () => {
		const recommended = CURRENTLY_RECOMMENDED_FLAGS as Record<string, unknown>;
		A.forEach(D.keys(recommended), (flag) => {
			expect(flag in CDK_CONTEXT).toBe(true);
		});
		const differing = A.filter(
			D.keys(recommended),
			(flag) => JSON.stringify(CDK_CONTEXT[flag]) !== JSON.stringify(recommended[flag]),
		);
		expect([...differing].sort()).toEqual([...OVERRIDDEN_FLAGS].sort());
		expect(CDK_CONTEXT[FLAG.CROSS_STACK]).toBe("strong");
		expect(CDK_CONTEXT[FLAG.METADATA]).toBe(false);
	});

	it("uses classic exports for cross-stack references and emits no CDK usage metadata", () => {
		A.forEach(everyCategory, (category) => {
			const text = JSON.stringify(rawTemplate("prod", category));
			expect(text).not.toContain("Fn::GetStackOutput");
			expect(text).not.toContain("AWS::CDK::Metadata");
		});
	});
});
