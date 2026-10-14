import { A } from "@mobily/ts-belt";
import { BlockPublicAccess, Bucket, CfnBucketPolicy } from "aws-cdk-lib/aws-s3";
import { describe, expect, it } from "vitest";
import { grantsEveryone } from "../src/policy/rules/public-buckets";
import { everyCategory, everyEnvironment, resourcesOfType } from "./support/assembly";
import { checkedApp, stackIn, synthesisError } from "./support/test-app";

const ALL_BLOCKED = {
	BlockPublicAcls: true,
	BlockPublicPolicy: true,
	IgnorePublicAcls: true,
	RestrictPublicBuckets: true,
};

type TStatement = { Effect?: string; Principal?: unknown; Condition?: unknown };

describe("no public S3", () => {
	it("blocks every form of public access on every bucket", () => {
		A.forEach(everyEnvironment, (environment) => {
			A.forEach(everyCategory, (category) => {
				A.forEach(resourcesOfType(environment, category, "AWS::S3::Bucket"), (bucket) => {
					expect(bucket.PublicAccessBlockConfiguration).toEqual(ALL_BLOCKED);
					expect(bucket.WebsiteConfiguration).toBeUndefined();
				});
			});
		});
	});

	it("never grants a bucket to everyone, and denies plain HTTP on every bucket", () => {
		A.forEach(everyEnvironment, (environment) => {
			A.forEach(everyCategory, (category) => {
				A.forEach(resourcesOfType(environment, category, "AWS::S3::BucketPolicy"), (policy) => {
					const statements = (policy.PolicyDocument as { Statement: ReadonlyArray<TStatement> }).Statement;
					expect(A.some(statements, grantsEveryone)).toBe(false);
					expect(JSON.stringify(statements)).toContain('"aws:SecureTransport":"false"');
				});
			});
		});
	});

	it("serves static assets through origin access control, scoped to the distribution", () => {
		const [policy] = resourcesOfType("prod", "edge", "AWS::S3::BucketPolicy");
		const text = JSON.stringify(policy);
		expect(text).toContain("cloudfront.amazonaws.com");
		expect(text).toContain("AWS:SourceArn");
		expect(resourcesOfType("prod", "edge", "AWS::CloudFront::OriginAccessControl")).toHaveLength(1);
	});

	it("fails synthesis for a bucket that allows public access (CPK-S3P1)", () => {
		const { app } = checkedApp();
		new Bucket(stackIn(app, "Open"), "Open", {
			blockPublicAccess: new BlockPublicAccess({
				blockPublicAcls: false,
				blockPublicPolicy: false,
				ignorePublicAcls: false,
				restrictPublicBuckets: false,
			}),
		});
		expect(synthesisError(app)).toContain("CPK-S3P1");
	});

	it("fails synthesis for a bucket policy that grants everyone without a condition", () => {
		const { app } = checkedApp();
		const stack = stackIn(app, "Leaky");
		const bucket = new Bucket(stack, "Leaky");
		new CfnBucketPolicy(stack, "LeakyPolicy", {
			bucket: bucket.bucketName,
			policyDocument: {
				Version: "2012-10-17",
				Statement: [
					{ Effect: "Allow", Principal: "*", Action: "s3:GetObject", Resource: `${bucket.bucketArn}/*` },
				],
			},
		});
		expect(synthesisError(app)).toContain("CPK-S3P1");
	});
});
