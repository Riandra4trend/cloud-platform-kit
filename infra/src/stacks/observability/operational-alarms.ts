import { A } from "@mobily/ts-belt";
import { Duration } from "aws-cdk-lib";
import {
	Alarm,
	ComparisonOperator,
	type IAlarmAction,
	Metric,
	Stats,
	TreatMissingData,
} from "aws-cdk-lib/aws-cloudwatch";
import type { Construct } from "constructs";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { ALARM_DESCRIPTION } from "../../messages/resources/message";
import type { TComputeStack } from "../compute/compute-stack";
import type { TDataStack } from "../data/data-stack";

export const OPERATIONAL_THRESHOLD = {
	DATABASE_CPU_PERCENT: 80,
	FREE_STORAGE_SHARE: 0.1,
	LATENCY_P99_SECONDS: 1.5,
} as const;

const BYTES_PER_GIB = 1024 ** 3;
const CONTAINER_INSIGHTS = "ECS/ContainerInsights";
const RUNNING_TASKS = "RunningTaskCount";
const FIVE_MINUTES = Duration.minutes(5);
const THREE_PERIODS = 3;

export const createOperationalAlarms = (
	scope: Construct,
	config: TEnvironmentConfig,
	prefix: string,
	compute: TComputeStack,
	data: TDataStack,
	actions: ReadonlyArray<IAlarmAction>,
): ReadonlyArray<Alarm> => {
	const alarms = [
		new Alarm(scope, "DatabaseCpu", {
			alarmName: `${prefix}-database-cpu`,
			alarmDescription: ALARM_DESCRIPTION.DATABASE_CPU,
			metric: data.database.metricCPUUtilization({ period: FIVE_MINUTES }),
			threshold: OPERATIONAL_THRESHOLD.DATABASE_CPU_PERCENT,
			evaluationPeriods: THREE_PERIODS,
			comparisonOperator: ComparisonOperator.GREATER_THAN_THRESHOLD,
			treatMissingData: TreatMissingData.MISSING,
		}),
		new Alarm(scope, "DatabaseStorage", {
			alarmName: `${prefix}-database-free-storage`,
			alarmDescription: ALARM_DESCRIPTION.DATABASE_STORAGE,
			metric: data.database.metricFreeStorageSpace({ period: FIVE_MINUTES }),
			threshold: config.data.allocatedStorageGiB * BYTES_PER_GIB * OPERATIONAL_THRESHOLD.FREE_STORAGE_SHARE,
			evaluationPeriods: 1,
			comparisonOperator: ComparisonOperator.LESS_THAN_THRESHOLD,
			treatMissingData: TreatMissingData.MISSING,
		}),
		new Alarm(scope, "RunningTasks", {
			alarmName: `${prefix}-running-tasks`,
			alarmDescription: ALARM_DESCRIPTION.RUNNING_TASKS,
			metric: new Metric({
				namespace: CONTAINER_INSIGHTS,
				metricName: RUNNING_TASKS,
				dimensionsMap: { ClusterName: compute.cluster.clusterName, ServiceName: compute.service.serviceName },
				statistic: Stats.MINIMUM,
				period: FIVE_MINUTES,
			}),
			threshold: config.compute.minCapacity,
			evaluationPeriods: 1,
			comparisonOperator: ComparisonOperator.LESS_THAN_THRESHOLD,
			treatMissingData: TreatMissingData.BREACHING,
		}),
		new Alarm(scope, "UnhealthyTargets", {
			alarmName: `${prefix}-unhealthy-targets`,
			alarmDescription: ALARM_DESCRIPTION.UNHEALTHY_TARGETS,
			metric: compute.targetGroup.metrics.unhealthyHostCount({
				period: FIVE_MINUTES,
				statistic: Stats.MAXIMUM,
			}),
			threshold: 0,
			evaluationPeriods: 1,
			comparisonOperator: ComparisonOperator.GREATER_THAN_THRESHOLD,
			treatMissingData: TreatMissingData.NOT_BREACHING,
		}),
		new Alarm(scope, "LatencyP99", {
			alarmName: `${prefix}-latency-p99`,
			alarmDescription: ALARM_DESCRIPTION.LATENCY_P99,
			metric: compute.loadBalancer.metrics.targetResponseTime({
				period: FIVE_MINUTES,
				statistic: Stats.p(99),
			}),
			threshold: OPERATIONAL_THRESHOLD.LATENCY_P99_SECONDS,
			evaluationPeriods: THREE_PERIODS,
			comparisonOperator: ComparisonOperator.GREATER_THAN_THRESHOLD,
			treatMissingData: TreatMissingData.NOT_BREACHING,
		}),
	];
	A.forEach(alarms, (alarm) => {
		A.forEach(actions, (action) => alarm.addAlarmAction(action));
	});
	return alarms;
};
