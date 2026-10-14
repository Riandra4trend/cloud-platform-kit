import { DATA_CLASSIFICATION } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { Match } from "aws-cdk-lib/assertions";
import { LogGroup } from "aws-cdk-lib/aws-logs";
import { Bucket, BucketEncryption } from "aws-cdk-lib/aws-s3";
import { describe, expect, it } from "vitest";
import { classify } from "../src/app/tags";
import { everyCategory, everyEnvironment, resourcesOfType, template } from "./support/assembly";
import { checkedApp, stackIn, synthesisError } from "./support/test-app";

const KEY_REFERENCE = Match.objectLike({ "Fn::ImportValue": Match.anyValue() });

describe("encryption at rest", () => {
	it("declares encryption on every bucket in every environment", () => {
		A.forEach(everyEnvironment, (environment) => {
			A.forEach(everyCategory, (category) => {
				A.forEach(resourcesOfType(environment, category, "AWS::S3::Bucket"), (bucket) => {
					expect(bucket.BucketEncryption).toBeDefined();
				});
			});
		});
	});

	it("encrypts the database with the customer-managed data key from the security stack", () => {
		A.forEach(everyEnvironment, (environment) => {
			template(environment, "data").hasResourceProperties("AWS::RDS::DBInstance", {
				StorageEncrypted: true,
				KmsKeyId: KEY_REFERENCE,
			});
		});
	});

	it("encrypts the audit trail, its bucket, the secret and the registry with customer-managed keys", () => {
		const security = template("prod", "security");
		security.hasResourceProperties("AWS::CloudTrail::Trail", { KMSKeyId: Match.anyValue() });
		security.hasResourceProperties("AWS::S3::Bucket", {
			BucketEncryption: {
				ServerSideEncryptionConfiguration: [
					Match.objectLike({ ServerSideEncryptionByDefault: Match.objectLike({ SSEAlgorithm: "aws:kms" }) }),
				],
			},
			ObjectLockEnabled: true,
		});
		security.hasResourceProperties("AWS::SecretsManager::Secret", { KmsKeyId: Match.anyValue() });
		security.hasResourceProperties("AWS::ECR::Repository", {
			EncryptionConfiguration: {
				EncryptionType: "KMS",
				KmsKey: Match.objectLike({ "Fn::GetAtt": Match.anyValue() }),
			},
		});
	});

	it("encrypts every log group and the alert topic with the operations key", () => {
		A.forEach(everyEnvironment, (environment) => {
			A.forEach(["network", "compute"] as const, (category) => {
				A.forEach(resourcesOfType(environment, category, "AWS::Logs::LogGroup"), (group) => {
					expect(group.KmsKeyId).toBeDefined();
				});
			});
			template(environment, "observability").hasResourceProperties("AWS::SNS::Topic", {
				KmsMasterKeyId: KEY_REFERENCE,
			});
		});
	});

	it("rotates every customer-managed key", () => {
		A.forEach(resourcesOfType("prod", "security", "AWS::KMS::Key"), (key) => {
			expect(key.EnableKeyRotation).toBe(true);
		});
		expect(resourcesOfType("prod", "security", "AWS::KMS::Key")).toHaveLength(3);
	});

	it("fails synthesis for a log group without a key (CPK-ENC1)", () => {
		const { app } = checkedApp();
		new LogGroup(stackIn(app, "Plain"), "Unencrypted");
		expect(synthesisError(app)).toContain("CPK-ENC1");
	});

	it("fails synthesis for personal data under S3-managed keys unless a reason is recorded (CPK-ENC2)", () => {
		const { app } = checkedApp();
		const bucket = new Bucket(stackIn(app, "Records"), "Records", {
			encryption: BucketEncryption.S3_MANAGED,
		});
		classify(bucket, DATA_CLASSIFICATION.PERSONAL);
		expect(synthesisError(app)).toContain("CPK-ENC2");
		const { app: kmsApp } = checkedApp();
		const protectedBucket = new Bucket(stackIn(kmsApp, "Records"), "Records", {
			encryption: BucketEncryption.KMS,
		});
		classify(protectedBucket, DATA_CLASSIFICATION.PERSONAL);
		expect(synthesisError(kmsApp)).not.toContain("CPK-ENC2");
	});
});
