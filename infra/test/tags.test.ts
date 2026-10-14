import { DATA_CLASSIFICATIONS, type ENVIRONMENT_NAMES } from "@cpk/contracts";
import { A, D } from "@mobily/ts-belt";
import { Tags } from "aws-cdk-lib";
import { Bucket } from "aws-cdk-lib/aws-s3";
import { describe, expect, it } from "vitest";
import { MANDATORY_TAG_KEYS, TAG_KEY } from "../src/app/tags";
import { everyCategory, everyEnvironment, rawTemplate } from "./support/assembly";
import { checkedApp, stackIn, synthesisError } from "./support/test-app";

type TTag = { Key: string; Value: string };

type TTaggedResource = { logicalId: string; type: string; tags: ReadonlyArray<TTag> };

const taggedResources = (environment: (typeof ENVIRONMENT_NAMES)[number]): ReadonlyArray<TTaggedResource> =>
	A.flat(
		A.map(everyCategory, (category) =>
			A.filterMap(D.toPairs(rawTemplate(environment, category).Resources), ([logicalId, resource]) => {
				const tags = resource.Properties?.Tags;
				return Array.isArray(tags)
					? { logicalId, type: resource.Type, tags: tags as ReadonlyArray<TTag> }
					: undefined;
			}),
		),
	);

const tagValue = (tags: ReadonlyArray<TTag>, key: string): string | undefined =>
	A.find(tags, (tag) => tag.Key === key)?.Value ?? undefined;

describe("mandatory tags", () => {
	it("tags every taggable resource with the five mandatory keys and valid values", () => {
		A.forEach(everyEnvironment, (environment) => {
			const resources = taggedResources(environment);
			expect(A.length(resources)).toBeGreaterThan(60);
			A.forEach(resources, (resource) => {
				A.forEach(MANDATORY_TAG_KEYS, (key) => {
					expect(tagValue(resource.tags, key), `${resource.logicalId} ${key}`).toBeTruthy();
				});
				expect(tagValue(resource.tags, TAG_KEY.ENVIRONMENT)).toBe(environment);
				expect(DATA_CLASSIFICATIONS).toContain(tagValue(resource.tags, TAG_KEY.DATA_CLASSIFICATION));
			});
		});
	});

	it("classifies the database, flow logs and load balancer logs as personal and static assets as public", () => {
		const resources = taggedResources("prod");
		const classOf = (type: string, fragment = ""): ReadonlyArray<string | undefined> =>
			A.map(
				A.filter(resources, (resource) => resource.type === type && resource.logicalId.includes(fragment)),
				(resource) => tagValue(resource.tags, TAG_KEY.DATA_CLASSIFICATION),
			);
		expect(classOf("AWS::RDS::DBInstance")).toEqual(["personal"]);
		expect(classOf("AWS::Logs::LogGroup", "FlowLogs")).toEqual(["personal"]);
		expect(classOf("AWS::S3::Bucket", "LoadBalancerLogs")).toEqual(["personal"]);
		expect(classOf("AWS::S3::Bucket", "StaticAssets")).toEqual(["public"]);
	});

	it("fails synthesis for a resource with an unknown classification (CPK-TAG1)", () => {
		const { app } = checkedApp();
		const bucket = new Bucket(stackIn(app, "Odd"), "Odd");
		Tags.of(bucket).add(TAG_KEY.DATA_CLASSIFICATION, "secret-sauce");
		const error = synthesisError(app);
		expect(error).toContain("CPK-TAG1[Invalid::DataClassification]");
		expect(error).toContain("CPK-TAG1[Missing::Owner]");
	});
});
