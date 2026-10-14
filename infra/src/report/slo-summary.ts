import type { TSlo, TSloAlarm } from "@cpk/contracts";
import { A, G } from "@mobily/ts-belt";
import { resourcePrefix } from "../app/naming";
import type { TEnvironmentConfig } from "../config/environment-config";
import {
	errorBudgetMinutes,
	FAST_BURN_POLICY,
	planBurnRateAlert,
	planBurnRateAlerts,
	type TBurnRateAlert,
} from "../slo/burn-rate";
import { compositeAlarmName, deploymentGuardName, windowAlarmName } from "../slo/slo-alarms";
import { sloTarget } from "../stacks/shared/slo-target";
import { allResources, ofType, type TSynthesizedStack, type TTemplateResource } from "./assembly-reader";
import { CFN_TYPE } from "./cfn-types";
import { numberOf, propertyOf } from "./template-values";

const PERCENT = 100;
const RULE_JOIN = { AND: " AND ", OR: " OR " } as const;

const alarmNamed = (
	resources: ReadonlyArray<TTemplateResource>,
	name: string,
): TTemplateResource | undefined =>
	A.find(resources, (resource) => propertyOf(resource, "AlarmName") === name) ?? undefined;

const thresholdOf = (resources: ReadonlyArray<TTemplateResource>, name: string): ReadonlyArray<number> => {
	const alarm = alarmNamed(resources, name);
	return alarm === undefined ? [] : [numberOf(propertyOf(alarm, "Threshold"))];
};

const periodOf = (alarm: TTemplateResource | undefined): number => {
	const metrics = propertyOf(alarm, "Metrics");
	const stat = G.isArray(metrics)
		? A.find(metrics as ReadonlyArray<Record<string, unknown>>, (metric) => metric.MetricStat !== undefined)
		: undefined;
	return numberOf((stat?.MetricStat as Record<string, unknown> | undefined)?.Period);
};

const alarmRow = (
	prefix: string,
	alert: TBurnRateAlert,
	resources: ReadonlyArray<TTemplateResource>,
): TSloAlarm => {
	const longAlarm = windowAlarmName(prefix, alert.severity, alert.longWindowMinutes);
	const shortAlarm = windowAlarmName(prefix, alert.severity, alert.shortWindowMinutes);
	return {
		severity: alert.severity,
		longWindowMinutes: alert.longWindowMinutes,
		shortWindowMinutes: alert.shortWindowMinutes,
		burnRate: alert.burnRate,
		errorRateThreshold: alert.errorRateThreshold,
		budgetConsumedPercent: alert.budgetConsumed * PERCENT,
		detectionSecondsAtFullOutage: alert.detectionSeconds,
		longAlarm,
		shortAlarm,
		synthesizedThresholds: [...thresholdOf(resources, longAlarm), ...thresholdOf(resources, shortAlarm)],
	};
};

const ruleText = (prefix: string, alerts: ReadonlyArray<TBurnRateAlert>): string =>
	A.join(
		A.map(
			alerts,
			(alert) =>
				`(ALARM(${windowAlarmName(prefix, alert.severity, alert.longWindowMinutes)})${RULE_JOIN.AND}ALARM(${windowAlarmName(prefix, alert.severity, alert.shortWindowMinutes)}))`,
		),
		RULE_JOIN.OR,
	);

export const sloSummary = (config: TEnvironmentConfig, stacks: ReadonlyArray<TSynthesizedStack>): TSlo => {
	const prefix = resourcePrefix(config);
	const target = sloTarget(config);
	const resources = allResources(stacks);
	const alarms = ofType(resources, CFN_TYPE.ALARM);
	const alerts = planBurnRateAlerts(target);
	const severities = A.uniq(A.map(alerts, (alert) => alert.severity));
	const composites = ofType(resources, CFN_TYPE.COMPOSITE_ALARM);
	const fastBurn = planBurnRateAlert(target, FAST_BURN_POLICY);
	const guardName = deploymentGuardName(prefix, fastBurn.shortWindowMinutes);
	const guard = alarmNamed(alarms, guardName);
	return {
		availabilityTarget: target.availability,
		periodDays: target.periodDays,
		errorBudgetMinutes: errorBudgetMinutes(target),
		alarms: [...A.map(alerts, (alert) => alarmRow(prefix, alert, alarms))],
		compositeAlarms: [
			...A.filterMap(severities, (severity) => {
				const name = compositeAlarmName(prefix, severity);
				const exists = A.some(composites, (composite) => propertyOf(composite, "AlarmName") === name);
				const group = A.filter(alerts, (alert) => alert.severity === severity);
				return exists ? { name, severity, rule: ruleText(prefix, group) } : undefined;
			}),
		],
		deploymentGuard: {
			alarm: guardName,
			threshold: numberOf(propertyOf(guard, "Threshold")),
			periodSeconds: periodOf(guard),
		},
	};
};
