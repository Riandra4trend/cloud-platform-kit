import { DATA_CLASSIFICATION } from "@cpk/contracts";
import { Duration, Validations } from "aws-cdk-lib";
import { BackupPlan, BackupPlanRule, BackupVault } from "aws-cdk-lib/aws-backup";
import { Certificate } from "aws-cdk-lib/aws-certificatemanager";
import { Distribution } from "aws-cdk-lib/aws-cloudfront";
import { HttpOrigin, S3BucketOrigin } from "aws-cdk-lib/aws-cloudfront-origins";
import { CfnTable } from "aws-cdk-lib/aws-dynamodb";
import { Bucket, CfnBucket } from "aws-cdk-lib/aws-s3";
import { CfnWebACL } from "aws-cdk-lib/aws-wafv2";
import { describe, expect, it } from "vitest";
import { classify } from "../src/app/tags";
import { AWS_REGION } from "../src/config/regions";
import { RESIDENCY_RULE } from "../src/policy/residency/types";
import { guardedApp, singapore, stackIn, synthesisError, virginia } from "./support/test-app";

const VISIBILITY = { cloudWatchMetricsEnabled: false, metricName: "edge", sampledRequestsEnabled: false };

describe("data residency guard", () => {
	it("fails synthesis when a data store would be created outside the approved regions", () => {
		const app = guardedApp();
		new Bucket(stackIn(app, "Elsewhere", singapore), "Records");
		const error = synthesisError(app);
		expect(error).toContain(RESIDENCY_RULE.REGION_NOT_APPROVED);
		expect(error).toContain(AWS_REGION.SINGAPORE);
	});

	it("fails closed for any resource type, not only the data stores it knows", () => {
		const app = guardedApp();
		new CfnTable(stackIn(app, "Elsewhere", singapore), "Table", {
			keySchema: [{ attributeName: "id", keyType: "HASH" }],
			attributeDefinitions: [{ attributeName: "id", attributeType: "S" }],
			billingMode: "PAY_PER_REQUEST",
		});
		expect(synthesisError(app)).toContain(RESIDENCY_RULE.REGION_NOT_APPROVED);
	});

	it("fails when a stack has no explicit region, because the guard cannot prove where it lands", () => {
		const app = guardedApp();
		new Bucket(stackIn(app, "Agnostic", {}), "Records");
		expect(synthesisError(app)).toContain(RESIDENCY_RULE.REGION_UNRESOLVED);
	});

	it("cannot be acknowledged away like a cdk-nag finding", () => {
		const app = guardedApp();
		const bucket = new Bucket(stackIn(app, "Elsewhere", singapore), "Records");
		Validations.of(bucket).acknowledge({
			id: RESIDENCY_RULE.REGION_NOT_APPROVED,
			reason: "attempt to silence the guard",
		});
		expect(synthesisError(app)).toContain(RESIDENCY_RULE.REGION_NOT_APPROVED);
	});

	it("accepts a region once it is approved in the profile", () => {
		const app = guardedApp([AWS_REGION.JAKARTA, AWS_REGION.SINGAPORE]);
		new Bucket(stackIn(app, "Approved", singapore), "Records");
		expect(synthesisError(app)).toBe("");
	});

	it("allows only the short list of global types that hold no personal data outside the region", () => {
		const allowed = guardedApp();
		const edge = stackIn(allowed, "EdgeGlobal", virginia);
		new Certificate(edge, "EdgeCertificate", { domainName: "static.example.com" });
		new CfnWebACL(edge, "EdgeAcl", {
			scope: "CLOUDFRONT",
			defaultAction: { allow: {} },
			visibilityConfig: VISIBILITY,
		});
		expect(synthesisError(allowed)).toBe("");
		const refused = guardedApp();
		new CfnWebACL(stackIn(refused, "RegionalElsewhere", virginia), "Acl", {
			scope: "REGIONAL",
			defaultAction: { allow: {} },
			visibilityConfig: VISIBILITY,
		});
		expect(synthesisError(refused)).toContain(RESIDENCY_RULE.REGION_NOT_APPROVED);
	});

	it("lets CloudFront front only buckets classified as public", () => {
		const app = guardedApp();
		const stack = stackIn(app, "Edge");
		const records = new Bucket(stack, "Records");
		classify(records, DATA_CLASSIFICATION.PERSONAL);
		new Distribution(stack, "Cdn", {
			defaultBehavior: { origin: S3BucketOrigin.withOriginAccessControl(records) },
		});
		new Distribution(stack, "Api", { defaultBehavior: { origin: new HttpOrigin("api.example.com") } });
		const error = synthesisError(app);
		expect(error.match(new RegExp(RESIDENCY_RULE.EDGE_ORIGIN_NOT_PUBLIC, "g"))?.length).toBe(2);
		const publicApp = guardedApp();
		const publicStack = stackIn(publicApp, "Edge");
		const assets = new Bucket(publicStack, "Assets");
		classify(assets, DATA_CLASSIFICATION.PUBLIC);
		new Distribution(publicStack, "Cdn", {
			defaultBehavior: { origin: S3BucketOrigin.withOriginAccessControl(assets) },
		});
		expect(synthesisError(publicApp)).toBe("");
	});

	it("refuses copies to destinations outside the approved regions or that cannot be verified", () => {
		const app = guardedApp();
		const stack = stackIn(app, "Copies");
		const plan = new BackupPlan(stack, "Plan");
		plan.addRule(
			new BackupPlanRule({
				copyActions: [
					{
						destinationBackupVault: BackupVault.fromBackupVaultArn(
							stack,
							"FarVault",
							"arn:aws:backup:us-east-1:111111111111:backup-vault:far-away",
						),
						moveToColdStorageAfter: Duration.days(30),
						deleteAfter: Duration.days(180),
					},
				],
			}),
		);
		new CfnBucket(stack, "Replicated", {
			versioningConfiguration: { status: "Enabled" },
			replicationConfiguration: {
				role: "arn:aws:iam::111111111111:role/replication",
				rules: [{ status: "Enabled", destination: { bucket: "arn:aws:s3:::somewhere-else" } }],
			},
		});
		const error = synthesisError(app);
		expect(error).toContain(RESIDENCY_RULE.COPY_OUTSIDE_REGION);
		expect(error).toContain(AWS_REGION.N_VIRGINIA);
		expect(error.match(new RegExp(RESIDENCY_RULE.COPY_OUTSIDE_REGION, "g"))?.length).toBe(2);
	});
});
