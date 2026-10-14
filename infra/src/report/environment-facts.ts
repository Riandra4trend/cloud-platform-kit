import { type TEnvironmentFacts, WAF_MODE } from "@cpk/contracts";
import { A, G } from "@mobily/ts-belt";
import { arnRegion } from "../config/refinements";
import { allResources, ofType, type TSynthesizedStack, type TTemplateResource } from "./assembly-reader";
import { CFN_PROPERTY, CFN_TYPE, ENDPOINT_TYPE, SCALING_METRIC } from "./cfn-types";
import { factsOf } from "./resource-facts";
import { isTrue, literalText, numberOf, propertyOf } from "./template-values";

const record = (value: unknown): Record<string, unknown> =>
	G.isObject(value) ? (value as Record<string, unknown>) : {};
const list = (value: unknown): ReadonlyArray<unknown> => (G.isArray(value) ? value : []);
const first = (resources: ReadonlyArray<TTemplateResource>): TTemplateResource | undefined =>
	A.head(resources) ?? undefined;
const fact = (resource: TTemplateResource | null | undefined, key: string): unknown =>
	resource === undefined || resource === null ? undefined : factsOf(resource)[key];

const SERVICE_PREFIX = /^com\.amazonaws\.[a-z0-9-]+\./;

const endpointNames = (resources: ReadonlyArray<TTemplateResource>, type: string): ReadonlyArray<string> =>
	A.map(
		A.filter(
			ofType(resources, CFN_TYPE.ENDPOINT),
			(endpoint) => propertyOf(endpoint, CFN_PROPERTY.ENDPOINT_TYPE) === type,
		),
		(endpoint) => literalText(propertyOf(endpoint, CFN_PROPERTY.SERVICE_NAME)).replace(SERVICE_PREFIX, ""),
	);

const scalingTarget = (resources: ReadonlyArray<TTemplateResource>, metric: string): number =>
	numberOf(
		record(
			propertyOf(
				A.find(
					ofType(resources, CFN_TYPE.SCALING_POLICY),
					(policy) =>
						record(
							record(propertyOf(policy, "TargetTrackingScalingPolicyConfiguration"))
								.PredefinedMetricSpecification,
						).PredefinedMetricType === metric,
				),
				"TargetTrackingScalingPolicyConfiguration",
			),
		).TargetValue,
	);

const wafMode = (resources: ReadonlyArray<TTemplateResource>): string => {
	const rules = list(propertyOf(first(ofType(resources, CFN_TYPE.WEB_ACL)), "Rules"));
	const counting = A.some(rules, (rule) => record(record(rule).OverrideAction).Count !== undefined);
	return counting ? WAF_MODE.COUNT : WAF_MODE.BLOCK;
};

const wafRuleGroups = (resources: ReadonlyArray<TTemplateResource>): ReadonlyArray<string> =>
	A.filterMap(list(propertyOf(first(ofType(resources, CFN_TYPE.WEB_ACL)), "Rules")), (rule) => {
		const name = record(record(record(rule).Statement).ManagedRuleGroupStatement).Name;
		return G.isString(name) ? name : undefined;
	});

const trailLock = (resources: ReadonlyArray<TTemplateResource>): Record<string, unknown> => {
	const locked = A.find(ofType(resources, CFN_TYPE.BUCKET), (bucket) =>
		isTrue(propertyOf(bucket, "ObjectLockEnabled")),
	);
	return record(record(record(propertyOf(locked, "ObjectLockConfiguration")).Rule).DefaultRetention);
};

const recoveryCopy = (resources: ReadonlyArray<TTemplateResource>): Record<string, unknown> => {
	const plan = record(propertyOf(first(ofType(resources, CFN_TYPE.BACKUP_PLAN)), "BackupPlan"));
	const rule = record(A.head(list(plan.BackupPlanRule)));
	return record(A.head(list(rule.CopyActions)));
};

export const environmentFacts = (stacks: ReadonlyArray<TSynthesizedStack>): TEnvironmentFacts => {
	const resources = allResources(stacks);
	const database = first(ofType(resources, CFN_TYPE.DB_INSTANCE));
	const service = first(ofType(resources, CFN_TYPE.ECS_SERVICE));
	const task = first(ofType(resources, CFN_TYPE.TASK_DEFINITION));
	const scalable = first(ofType(resources, CFN_TYPE.SCALABLE_TARGET));
	const interfaces = A.filter(
		ofType(resources, CFN_TYPE.ENDPOINT),
		(endpoint) => propertyOf(endpoint, CFN_PROPERTY.ENDPOINT_TYPE) === ENDPOINT_TYPE.INTERFACE,
	);
	const lock = trailLock(resources);
	const copy = recoveryCopy(resources);
	const copyDays = record(copy.Lifecycle).DeleteAfterDays;
	const distribution = record(
		propertyOf(first(ofType(resources, CFN_TYPE.DISTRIBUTION)), "DistributionConfig"),
	);
	const serviceLogs = A.find(ofType(resources, CFN_TYPE.LOG_GROUP), (group) =>
		group.path.includes("/ServiceLogs/"),
	);
	return {
		availabilityZones: [
			...A.uniq(
				A.filterMap(ofType(resources, CFN_TYPE.SUBNET), (subnet) => {
					const zone = propertyOf(subnet, CFN_PROPERTY.AVAILABILITY_ZONE);
					return G.isString(zone) ? zone : undefined;
				}),
			),
		],
		natGateways: ofType(resources, CFN_TYPE.NAT_GATEWAY).length,
		interfaceEndpoints: [...endpointNames(resources, ENDPOINT_TYPE.INTERFACE)],
		gatewayEndpoints: [...endpointNames(resources, ENDPOINT_TYPE.GATEWAY)],
		interfaceEndpointSubnets: list(propertyOf(first(interfaces), CFN_PROPERTY.SUBNET_IDS)).length,
		databaseEngine: String(fact(database, "engine") ?? ""),
		databaseEngineVersion: String(fact(database, "engineVersion") ?? ""),
		databaseInstanceClass: String(fact(database, "instanceClass") ?? ""),
		databaseStorageGiB: numberOf(fact(database, "storageGiB")),
		multiAz: fact(database, "multiAz") === true,
		databaseDeletionProtection: fact(database, "deletionProtection") === true,
		loadBalancerDeletionProtection:
			fact(first(ofType(resources, CFN_TYPE.LOAD_BALANCER)), "deletionProtection") === true,
		backupRetentionDays: numberOf(fact(database, "backupRetentionDays")),
		taskCpu: numberOf(fact(task, "cpu")),
		taskMemoryMiB: numberOf(fact(task, "memoryMiB")),
		desiredTasks: numberOf(fact(service, "desiredCount")),
		minTasks: numberOf(propertyOf(scalable, "MinCapacity")),
		maxTasks: numberOf(propertyOf(scalable, "MaxCapacity")),
		cpuTargetPercent: scalingTarget(resources, SCALING_METRIC.CPU),
		requestsPerTarget: scalingTarget(resources, SCALING_METRIC.REQUESTS),
		circuitBreakerRollback: fact(service, "rollback") === true,
		deploymentAlarms: numberOf(fact(service, "deploymentAlarms")),
		wafMode: wafMode(resources),
		wafRuleGroups: [...wafRuleGroups(resources)],
		guardDuty: ofType(resources, CFN_TYPE.DETECTOR).length > 0,
		trailLockMode: String(lock.Mode ?? ""),
		trailRetentionDays: numberOf(lock.Days),
		customerManagedKeys: ofType(resources, CFN_TYPE.KEY).length,
		cdnPriceClass: String(distribution.PriceClass ?? ""),
		logRetentionDays: numberOf(fact(serviceLogs, "retentionDays")),
		recoveryRegion: G.isString(copy.DestinationBackupVaultArn)
			? arnRegion(copy.DestinationBackupVaultArn)
			: null,
		recoveryCopyRetentionDays: G.isNumber(copyDays) ? copyDays : null,
	};
};
