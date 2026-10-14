import { LOCK_MODE } from "@cpk/contracts";
import { Duration, RemovalPolicy, type Stack } from "aws-cdk-lib";
import { ReadWriteType, Trail } from "aws-cdk-lib/aws-cloudtrail";
import type { IKey } from "aws-cdk-lib/aws-kms";
import {
	BlockPublicAccess,
	Bucket,
	BucketEncryption,
	type IBucket,
	ObjectLockRetention,
	ObjectOwnership,
} from "aws-cdk-lib/aws-s3";
import { match } from "ts-pattern";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { auditTrailName } from "./audit-trail-name";

export type TAuditTrail = {
	bucket: Bucket;
	trail: Trail;
};

const ACCESS_LOG_PREFIX = "audit-trail/";
const NONCURRENT_VERSION_DAYS = 1;
const LIFECYCLE_RULE_ID = "expire-after-lock";

const lockRetention = (config: TEnvironmentConfig): ObjectLockRetention => {
	const retention = Duration.days(config.security.trailRetentionDays);
	return match(config.security.trailLockMode)
		.with(LOCK_MODE.COMPLIANCE, () => ObjectLockRetention.compliance(retention))
		.with(LOCK_MODE.GOVERNANCE, () => ObjectLockRetention.governance(retention))
		.exhaustive();
};

export const createAuditTrail = (
	stack: Stack,
	config: TEnvironmentConfig,
	auditKey: IKey,
	accessLogsBucket: IBucket,
): TAuditTrail => {
	const bucket = new Bucket(stack, "AuditTrailBucket", {
		encryption: BucketEncryption.KMS,
		encryptionKey: auditKey,
		bucketKeyEnabled: true,
		blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
		enforceSSL: true,
		versioned: true,
		objectLockEnabled: true,
		objectLockDefaultRetention: lockRetention(config),
		objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
		serverAccessLogsBucket: accessLogsBucket,
		serverAccessLogsPrefix: ACCESS_LOG_PREFIX,
		lifecycleRules: [
			{
				id: LIFECYCLE_RULE_ID,
				expiration: Duration.days(config.security.trailRetentionDays),
				noncurrentVersionExpiration: Duration.days(NONCURRENT_VERSION_DAYS),
			},
		],
		removalPolicy: RemovalPolicy.RETAIN,
	});
	const trail = new Trail(stack, "AuditTrail", {
		trailName: auditTrailName(config),
		bucket,
		encryptionKey: auditKey,
		isMultiRegionTrail: true,
		includeGlobalServiceEvents: true,
		enableFileValidation: true,
		managementEvents: ReadWriteType.ALL,
	});
	return { bucket, trail };
};
