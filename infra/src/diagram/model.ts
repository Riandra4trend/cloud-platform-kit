import type { TEnvironmentFacts, TEnvironmentName } from "@cpk/contracts";
import { A, G } from "@mobily/ts-belt";
import { DIAGRAM_MESSAGE } from "../messages/diagram/message";
import { allResources, ofType, type TSynthesizedStack } from "../report/assembly-reader";
import { CFN_TYPE } from "../report/cfn-types";
import { numberOf, propertyOf } from "../report/template-values";

export type TDiagramModel = {
	environment: TEnvironmentName;
	label: string;
	region: string;
	zones: ReadonlyArray<string>;
	natZones: ReadonlyArray<string>;
	taskZones: ReadonlyArray<string>;
	taskSize: string;
	scaling: string;
	interfaceEndpoints: ReadonlyArray<string>;
	gatewayEndpoints: ReadonlyArray<string>;
	databaseEngine: string;
	databaseVersion: string;
	databaseClass: string;
	multiAz: boolean;
	listenerPort: number;
	servicePort: number;
	databasePort: number;
	wafMode: string;
	wafGroups: number;
	keys: number;
	guardDuty: boolean;
	trailLock: string;
	trailDays: number;
	windowAlarms: number;
	compositeAlarms: number;
	priceClass: string;
};

const ENGINE_PORT: Readonly<Record<string, number>> = { postgres: 5432, mysql: 3306, mariadb: 3306 };
const CPU_UNITS = 1024;
const MIB_PER_GIB = 1024;
const WINDOW_ALARM = /-slo-(page|ticket)-/;

const natZones = (
	stacks: ReadonlyArray<TSynthesizedStack>,
	zones: ReadonlyArray<string>,
): ReadonlyArray<string> => {
	const resources = allResources(stacks);
	const subnetZone = (logicalId: string): string | undefined => {
		const subnet =
			A.find(ofType(resources, CFN_TYPE.SUBNET), (resource) => resource.logicalId === logicalId) ?? undefined;
		const zone = propertyOf(subnet, "AvailabilityZone");
		return G.isString(zone) ? zone : undefined;
	};
	return A.filter(zones, (zone) =>
		A.some(ofType(resources, CFN_TYPE.NAT_GATEWAY), (nat) => {
			const subnetRef = propertyOf(nat, "SubnetId") as { Ref?: string } | undefined;
			return subnetRef?.Ref !== undefined && subnetZone(subnetRef.Ref) === zone;
		}),
	);
};

const spreadTasks = (zones: ReadonlyArray<string>, desired: number): ReadonlyArray<string> =>
	A.take(zones, Math.min(desired, A.length(zones)));

const firstPort = (stacks: ReadonlyArray<TSynthesizedStack>, type: string): number =>
	numberOf(propertyOf(A.head(ofType(allResources(stacks), type)) ?? undefined, "Port"));

const formatSize = (cpu: number, memoryMiB: number): string =>
	`${cpu / CPU_UNITS} ${DIAGRAM_MESSAGE.VCPU}, ${memoryMiB / MIB_PER_GIB} ${DIAGRAM_MESSAGE.GIB}`;

export const diagramModel = (
	environment: TEnvironmentName,
	label: string,
	region: string,
	facts: TEnvironmentFacts,
	stacks: ReadonlyArray<TSynthesizedStack>,
): TDiagramModel => {
	const resources = allResources(stacks);
	const alarmNames = A.map(ofType(resources, CFN_TYPE.ALARM), (alarm) =>
		String(propertyOf(alarm, "AlarmName") ?? ""),
	);
	return {
		environment,
		label,
		region,
		zones: facts.availabilityZones,
		natZones: natZones(stacks, facts.availabilityZones),
		taskZones: spreadTasks(facts.availabilityZones, facts.desiredTasks),
		taskSize: formatSize(facts.taskCpu, facts.taskMemoryMiB),
		scaling: `${facts.minTasks} ${DIAGRAM_MESSAGE.RANGE_TO} ${facts.maxTasks} ${DIAGRAM_MESSAGE.TASKS}`,
		interfaceEndpoints: facts.interfaceEndpoints,
		gatewayEndpoints: facts.gatewayEndpoints,
		databaseEngine: facts.databaseEngine,
		databaseVersion: facts.databaseEngineVersion,
		databaseClass: facts.databaseInstanceClass,
		multiAz: facts.multiAz,
		listenerPort: A.reduce(
			A.map(ofType(resources, "AWS::ElasticLoadBalancingV2::Listener"), (listener) =>
				numberOf(propertyOf(listener, "Port")),
			),
			0,
			Math.max,
		),
		servicePort: firstPort(stacks, CFN_TYPE.TARGET_GROUP),
		databasePort: ENGINE_PORT[facts.databaseEngine] ?? 0,
		wafMode: facts.wafMode,
		wafGroups: A.length(facts.wafRuleGroups),
		keys: facts.customerManagedKeys,
		guardDuty: facts.guardDuty,
		trailLock: facts.trailLockMode,
		trailDays: facts.trailRetentionDays,
		windowAlarms: A.length(A.filter(alarmNames, (name) => WINDOW_ALARM.test(name))),
		compositeAlarms: A.length(ofType(resources, CFN_TYPE.COMPOSITE_ALARM)),
		priceClass: facts.cdnPriceClass,
	};
};
