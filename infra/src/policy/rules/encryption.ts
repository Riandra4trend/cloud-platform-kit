import { DATA_CLASSIFICATION } from "@cpk/contracts";
import { A, D, G } from "@mobily/ts-belt";
import { type CfnResource, Stack } from "aws-cdk-lib";
import { CfnBackupVault } from "aws-cdk-lib/aws-backup";
import { CfnRepository } from "aws-cdk-lib/aws-ecr";
import { CfnLogGroup } from "aws-cdk-lib/aws-logs";
import { CfnDBCluster, CfnDBInstance } from "aws-cdk-lib/aws-rds";
import { CfnBucket } from "aws-cdk-lib/aws-s3";
import { CfnSecret } from "aws-cdk-lib/aws-secretsmanager";
import { CfnTopic } from "aws-cdk-lib/aws-sns";
import { CfnQueue } from "aws-cdk-lib/aws-sqs";
import { NagRuleCompliance, type NagRuleResult } from "cdk-nag";
import { match, P } from "ts-pattern";
import { classificationOf } from "../resource-tags";

export const KEY_REFERENCE = {
	SERVICE_MANAGED: "service-managed",
	CUSTOMER_MANAGED: "customer-managed",
} as const;
export type TKeyReference = (typeof KEY_REFERENCE)[keyof typeof KEY_REFERENCE];

type TEncryption = TKeyReference | null;
type TKeyExtractor = (node: CfnResource) => TEncryption;

const AWS_MANAGED_ALIAS = /alias\/aws\//;
const KMS_SSE: ReadonlySet<string> = new Set(["aws:kms", "aws:kms:dsse"]);
const KMS_REPOSITORY: ReadonlySet<string> = new Set(["KMS", "KMS_DSSE"]);
const KEY_PROTECTED: ReadonlySet<string> = new Set([
	DATA_CLASSIFICATION.PERSONAL,
	DATA_CLASSIFICATION.CONFIDENTIAL,
]);

const keyReference = (key: unknown): TKeyReference =>
	G.isString(key) && AWS_MANAGED_ALIAS.test(key)
		? KEY_REFERENCE.SERVICE_MANAGED
		: KEY_REFERENCE.CUSTOMER_MANAGED;

const keyOrServiceManaged = (key: unknown): TKeyReference =>
	key === undefined ? KEY_REFERENCE.SERVICE_MANAGED : keyReference(key);

const optionalKey = (key: unknown): TEncryption => (key === undefined ? null : keyReference(key));

type TBucketEncryption = {
	serverSideEncryptionConfiguration?: ReadonlyArray<{
		serverSideEncryptionByDefault?: { sseAlgorithm?: string; kmsMasterKeyId?: unknown };
	}>;
};

const bucketKey = (bucket: CfnBucket): TEncryption => {
	const encryption = Stack.of(bucket).resolve(bucket.bucketEncryption) as TBucketEncryption | undefined;
	const defaults = A.head(encryption?.serverSideEncryptionConfiguration ?? [])?.serverSideEncryptionByDefault;
	return match(defaults?.sseAlgorithm)
		.with(P.nullish, () => null)
		.when(
			(algorithm) => KMS_SSE.has(algorithm),
			() => keyReference(defaults?.kmsMasterKeyId),
		)
		.otherwise(() => KEY_REFERENCE.SERVICE_MANAGED);
};

const repositoryKey = (repository: CfnRepository): TEncryption => {
	const config = Stack.of(repository).resolve(repository.encryptionConfiguration) as
		| { encryptionType?: string; kmsKey?: unknown }
		| undefined;
	return match(config?.encryptionType)
		.with(P.nullish, () => null)
		.when(
			(type) => KMS_REPOSITORY.has(type),
			() => keyReference(config?.kmsKey),
		)
		.otherwise(() => KEY_REFERENCE.SERVICE_MANAGED);
};

const isTrue = (node: CfnResource, value: unknown): boolean => Stack.of(node).resolve(value) === true;

const EXTRACTORS: Readonly<Record<string, TKeyExtractor>> = {
	[CfnBucket.CFN_RESOURCE_TYPE_NAME]: (node) => bucketKey(node as CfnBucket),
	[CfnDBInstance.CFN_RESOURCE_TYPE_NAME]: (node) => {
		const db = node as CfnDBInstance;
		return isTrue(db, db.storageEncrypted) ? keyOrServiceManaged(db.kmsKeyId) : null;
	},
	[CfnDBCluster.CFN_RESOURCE_TYPE_NAME]: (node) => {
		const cluster = node as CfnDBCluster;
		return isTrue(cluster, cluster.storageEncrypted) ? keyOrServiceManaged(cluster.kmsKeyId) : null;
	},
	[CfnLogGroup.CFN_RESOURCE_TYPE_NAME]: (node) => optionalKey((node as CfnLogGroup).kmsKeyId),
	[CfnTopic.CFN_RESOURCE_TYPE_NAME]: (node) => optionalKey((node as CfnTopic).kmsMasterKeyId),
	[CfnQueue.CFN_RESOURCE_TYPE_NAME]: (node) => {
		const queue = node as CfnQueue;
		return queue.kmsMasterKeyId === undefined && !isTrue(queue, queue.sqsManagedSseEnabled)
			? null
			: keyOrServiceManaged(queue.kmsMasterKeyId);
	},
	[CfnSecret.CFN_RESOURCE_TYPE_NAME]: (node) => keyOrServiceManaged((node as CfnSecret).kmsKeyId),
	[CfnRepository.CFN_RESOURCE_TYPE_NAME]: (node) => repositoryKey(node as CfnRepository),
	[CfnBackupVault.CFN_RESOURCE_TYPE_NAME]: (node) =>
		keyOrServiceManaged((node as CfnBackupVault).encryptionKeyArn),
};

export const ENCRYPTION_CHECKED_TYPES: ReadonlyArray<string> = D.keys(EXTRACTORS);

export const encryptionState = (node: CfnResource): TEncryption | undefined =>
	EXTRACTORS[node.cfnResourceType]?.(node);

export const encryptionAtRest = (node: CfnResource): NagRuleResult =>
	match(encryptionState(node))
		.with(undefined, () => NagRuleCompliance.NOT_APPLICABLE)
		.with(null, () => NagRuleCompliance.NON_COMPLIANT)
		.otherwise(() => NagRuleCompliance.COMPLIANT);

export const customerManagedKeyForSensitiveData = (node: CfnResource): NagRuleResult => {
	const classification = classificationOf(node);
	const sensitive = classification !== null && KEY_PROTECTED.has(classification);
	return match({ state: encryptionState(node), sensitive })
		.with({ state: undefined }, () => NagRuleCompliance.NOT_APPLICABLE)
		.with({ sensitive: false }, () => NagRuleCompliance.NOT_APPLICABLE)
		.with({ state: KEY_REFERENCE.CUSTOMER_MANAGED }, () => NagRuleCompliance.COMPLIANT)
		.otherwise(() => NagRuleCompliance.NON_COMPLIANT);
};
