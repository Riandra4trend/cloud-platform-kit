import type { TEnvironmentFacts, TEnvironmentReport } from "@cpk/contracts";
import { A, G } from "@mobily/ts-belt";
import { formatDays, formatTarget } from "../../lib/format";
import { ENVIRONMENTS_MESSAGE, FACT_LABEL } from "../../messages/environments/message";

export type TCellValue = string | number | boolean;
export type TComparisonRow = { label: string; values: ReadonlyArray<TCellValue>; differs: boolean };

type TFactReader = { label: string; read: (environment: TEnvironmentReport) => TCellValue };

const facts = (environment: TEnvironmentReport): TEnvironmentFacts => environment.facts;
const SLASH = " / ";
const LIST = ", ";

const recoveryCopy = (environment: TEnvironmentReport): string => {
	const region = facts(environment).recoveryRegion;
	const days = facts(environment).recoveryCopyRetentionDays;
	return region === null || days === null
		? ENVIRONMENTS_MESSAGE.OFF
		: A.join([region, formatDays(days)], LIST);
};

const READERS: ReadonlyArray<TFactReader> = [
	{ label: FACT_LABEL.ZONES, read: (environment) => A.length(facts(environment).availabilityZones) },
	{ label: FACT_LABEL.NAT, read: (environment) => facts(environment).natGateways },
	{ label: FACT_LABEL.ENDPOINTS, read: (environment) => A.length(facts(environment).interfaceEndpoints) },
	{ label: FACT_LABEL.ENDPOINT_ZONES, read: (environment) => facts(environment).interfaceEndpointSubnets },
	{ label: FACT_LABEL.DATABASE, read: (environment) => facts(environment).databaseInstanceClass },
	{ label: FACT_LABEL.MULTI_AZ, read: (environment) => facts(environment).multiAz },
	{
		label: FACT_LABEL.DATABASE_PROTECTION,
		read: (environment) => facts(environment).databaseDeletionProtection,
	},
	{
		label: FACT_LABEL.BALANCER_PROTECTION,
		read: (environment) => facts(environment).loadBalancerDeletionProtection,
	},
	{ label: FACT_LABEL.BACKUPS, read: (environment) => facts(environment).backupRetentionDays },
	{
		label: FACT_LABEL.TASK_SIZE,
		read: (environment) => `${facts(environment).taskCpu}${SLASH}${facts(environment).taskMemoryMiB}`,
	},
	{
		label: FACT_LABEL.TASKS,
		read: (environment) =>
			A.join(
				A.map(
					[facts(environment).minTasks, facts(environment).desiredTasks, facts(environment).maxTasks],
					String,
				),
				SLASH,
			),
	},
	{ label: FACT_LABEL.CPU_TARGET, read: (environment) => facts(environment).cpuTargetPercent },
	{ label: FACT_LABEL.REQUESTS, read: (environment) => facts(environment).requestsPerTarget },
	{ label: FACT_LABEL.WAF, read: (environment) => facts(environment).wafMode },
	{ label: FACT_LABEL.GUARDDUTY, read: (environment) => facts(environment).guardDuty },
	{
		label: FACT_LABEL.TRAIL,
		read: (environment) =>
			A.join([facts(environment).trailLockMode, formatDays(facts(environment).trailRetentionDays)], LIST),
	},
	{ label: FACT_LABEL.LOGS, read: (environment) => facts(environment).logRetentionDays },
	{ label: FACT_LABEL.SLO, read: (environment) => formatTarget(environment.slo.availabilityTarget) },
	{ label: FACT_LABEL.KEYS, read: (environment) => facts(environment).customerManagedKeys },
	{ label: FACT_LABEL.RECOVERY, read: recoveryCopy },
];

export const comparisonRows = (
	environments: ReadonlyArray<TEnvironmentReport>,
): ReadonlyArray<TComparisonRow> =>
	A.map(READERS, (reader) => {
		const values = A.map(environments, reader.read);
		return { label: reader.label, values, differs: A.length(A.uniq(values)) > 1 };
	});

export const isFlag = (value: TCellValue): value is boolean => G.isBoolean(value);
