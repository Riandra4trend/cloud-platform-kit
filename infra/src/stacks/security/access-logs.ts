import { DATA_CLASSIFICATION } from "@cpk/contracts";
import { Duration, RemovalPolicy, type Stack } from "aws-cdk-lib";
import { PolicyStatement, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import {
	BlockPublicAccess,
	Bucket,
	BucketEncryption,
	type IBucket,
	ObjectOwnership,
} from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";
import { accessLogsBucketName } from "../../app/naming";
import { classify } from "../../app/tags";
import type { TEnvironmentConfig } from "../../config/environment-config";

const S3_LOGGING_SERVICE = "logging.s3.amazonaws.com";
const LIFECYCLE_RULE_ID = "expire-access-logs";

export const createAccessLogsBucket = (stack: Stack, config: TEnvironmentConfig): Bucket => {
	const bucket = new Bucket(stack, "AccessLogsBucket", {
		bucketName: accessLogsBucketName(config),
		encryption: BucketEncryption.S3_MANAGED,
		blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
		enforceSSL: true,
		versioned: true,
		objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
		lifecycleRules: [
			{ id: LIFECYCLE_RULE_ID, expiration: Duration.days(config.security.trailRetentionDays) },
		],
		removalPolicy: RemovalPolicy.RETAIN,
	});
	bucket.addToResourcePolicy(
		new PolicyStatement({
			sid: "AllowServerAccessLogDeliveryFromThisAccount",
			principals: [new ServicePrincipal(S3_LOGGING_SERVICE)],
			actions: ["s3:PutObject"],
			resources: [bucket.arnForObjects("*")],
			conditions: { StringEquals: { "aws:SourceAccount": stack.account } },
		}),
	);
	classify(bucket, DATA_CLASSIFICATION.INTERNAL);
	return bucket;
};

export const importAccessLogsBucket = (scope: Construct, config: TEnvironmentConfig): IBucket =>
	Bucket.fromBucketName(scope, "AccessLogsBucket", accessLogsBucketName(config));
