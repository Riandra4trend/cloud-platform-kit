import { A, D, G } from "@mobily/ts-belt";
import type { TTemplateResource } from "./assembly-reader";
import { CFN_PROPERTY, CFN_TYPE, LOAD_BALANCER_ATTRIBUTE, VERSIONING_ENABLED } from "./cfn-types";
import { isTrue, numberOf, propertyOf } from "./template-values";

export type TFacts = Readonly<Record<string, string | number | boolean>>;
type TFactExtractor = (resource: TTemplateResource) => TFacts;

const record = (value: unknown): Record<string, unknown> =>
	G.isObject(value) ? (value as Record<string, unknown>) : {};

const list = (value: unknown): ReadonlyArray<unknown> => (G.isArray(value) ? value : []);

const bucketFacts: TFactExtractor = (resource) => {
	const encryption = A.head(
		list(record(propertyOf(resource, "BucketEncryption")).ServerSideEncryptionConfiguration),
	);
	const algorithm = record(record(encryption).ServerSideEncryptionByDefault).SSEAlgorithm;
	const block = record(propertyOf(resource, "PublicAccessBlockConfiguration"));
	return {
		encryption: G.isString(algorithm) ? algorithm : "none",
		versioned: record(propertyOf(resource, "VersioningConfiguration")).Status === VERSIONING_ENABLED,
		objectLock: isTrue(propertyOf(resource, "ObjectLockEnabled")),
		publicAccessBlocked: A.every(D.values(block), isTrue) && D.keys(block).length === 4,
	};
};

const databaseFacts: TFactExtractor = (resource) => ({
	engine: String(propertyOf(resource, CFN_PROPERTY.ENGINE) ?? ""),
	engineVersion: String(propertyOf(resource, CFN_PROPERTY.ENGINE_VERSION) ?? ""),
	instanceClass: String(propertyOf(resource, CFN_PROPERTY.INSTANCE_CLASS) ?? ""),
	multiAz: isTrue(propertyOf(resource, CFN_PROPERTY.MULTI_AZ)),
	deletionProtection: isTrue(propertyOf(resource, CFN_PROPERTY.DELETION_PROTECTION)),
	storageGiB: numberOf(propertyOf(resource, CFN_PROPERTY.ALLOCATED_STORAGE)),
	encrypted: isTrue(propertyOf(resource, CFN_PROPERTY.STORAGE_ENCRYPTED)),
	backupRetentionDays: numberOf(propertyOf(resource, CFN_PROPERTY.BACKUP_RETENTION)),
});

const logGroupFacts: TFactExtractor = (resource) => ({
	retentionDays: numberOf(propertyOf(resource, CFN_PROPERTY.RETENTION_DAYS)),
	customerManagedKey: propertyOf(resource, CFN_PROPERTY.KMS_KEY) !== undefined,
});

const serviceFacts: TFactExtractor = (resource) => {
	const deployment = record(propertyOf(resource, "DeploymentConfiguration"));
	const breaker = record(deployment.DeploymentCircuitBreaker);
	return {
		desiredCount: numberOf(propertyOf(resource, "DesiredCount")),
		circuitBreaker: isTrue(breaker.Enable),
		rollback: isTrue(breaker.Rollback),
		deploymentAlarms: list(record(deployment.Alarms).AlarmNames).length,
	};
};

const loadBalancerFacts: TFactExtractor = (resource) => {
	const attributes = list(propertyOf(resource, "LoadBalancerAttributes"));
	const attribute = (key: string): unknown =>
		record(A.find(attributes, (item) => record(item).Key === key)).Value;
	return {
		scheme: String(propertyOf(resource, "Scheme") ?? ""),
		deletionProtection: isTrue(attribute(LOAD_BALANCER_ATTRIBUTE.DELETION_PROTECTION)),
		accessLogs: isTrue(attribute(LOAD_BALANCER_ATTRIBUTE.ACCESS_LOGS)),
		dropInvalidHeaders: isTrue(attribute(LOAD_BALANCER_ATTRIBUTE.DROP_INVALID_HEADERS)),
	};
};

const FACTS: Readonly<Record<string, TFactExtractor>> = {
	[CFN_TYPE.BUCKET]: bucketFacts,
	[CFN_TYPE.DB_INSTANCE]: databaseFacts,
	[CFN_TYPE.LOG_GROUP]: logGroupFacts,
	[CFN_TYPE.ECS_SERVICE]: serviceFacts,
	[CFN_TYPE.LOAD_BALANCER]: loadBalancerFacts,
	[CFN_TYPE.KEY]: (resource) => ({ rotation: isTrue(propertyOf(resource, "EnableKeyRotation")) }),
	[CFN_TYPE.TRAIL]: (resource) => ({
		multiRegion: isTrue(propertyOf(resource, "IsMultiRegionTrail")),
		fileValidation: isTrue(propertyOf(resource, "EnableLogFileValidation")),
	}),
	[CFN_TYPE.ROLE]: (resource) => ({
		permissionsBoundary: propertyOf(resource, "PermissionsBoundary") !== undefined,
	}),
	[CFN_TYPE.REPOSITORY]: (resource) => ({
		scanOnPush: isTrue(record(propertyOf(resource, "ImageScanningConfiguration")).ScanOnPush),
		tagMutability: String(propertyOf(resource, "ImageTagMutability") ?? ""),
	}),
	[CFN_TYPE.TASK_DEFINITION]: (resource) => ({
		cpu: numberOf(propertyOf(resource, "Cpu")),
		memoryMiB: numberOf(propertyOf(resource, "Memory")),
		containers: list(propertyOf(resource, "ContainerDefinitions")).length,
	}),
	[CFN_TYPE.ALARM]: (resource) => ({ threshold: numberOf(propertyOf(resource, "Threshold")) }),
	[CFN_TYPE.ENDPOINT]: (resource) => ({
		endpointType: String(propertyOf(resource, CFN_PROPERTY.ENDPOINT_TYPE) ?? ""),
	}),
	[CFN_TYPE.WEB_ACL]: (resource) => ({
		rules: list(propertyOf(resource, "Rules")).length,
		scope: String(propertyOf(resource, "Scope") ?? ""),
	}),
};

export const factsOf = (resource: TTemplateResource): TFacts => FACTS[resource.Type]?.(resource) ?? {};
