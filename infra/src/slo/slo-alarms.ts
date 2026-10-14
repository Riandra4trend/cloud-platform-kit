import { ALERT_SEVERITY, type TAlertSeverity } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { Duration } from "aws-cdk-lib";
import {
	Alarm,
	AlarmRule,
	AlarmState,
	ComparisonOperator,
	CompositeAlarm,
	type IAlarmAction,
	type IAlarmRule,
	TreatMissingData,
} from "aws-cdk-lib/aws-cloudwatch";
import type { Construct } from "constructs";
import { ALARM_DESCRIPTION } from "../messages/resources/message";
import type { TErrorRatio } from "./availability-sli";
import {
	FAST_BURN_POLICY,
	planBurnRateAlert,
	planBurnRateAlerts,
	SRE_WORKBOOK_POLICIES,
	type TBurnRateAlert,
	type TBurnRatePolicy,
	type TSloTarget,
} from "./burn-rate";
import { SINGLE_EVALUATION_PERIOD } from "./cloudwatch-limits";
import { windowLabel } from "./windows";

export type TSloAlarmProps = {
	namePrefix: string;
	target: TSloTarget;
	errorRatio: TErrorRatio;
	actions: ReadonlyArray<IAlarmAction>;
	policies?: ReadonlyArray<TBurnRatePolicy>;
};

export type TWindowAlarmPair = {
	alert: TBurnRateAlert;
	long: Alarm;
	short: Alarm;
};

export type TSloAlarms = {
	pairs: ReadonlyArray<TWindowAlarmPair>;
	composites: ReadonlyArray<CompositeAlarm>;
};

export const windowAlarmName = (prefix: string, severity: TAlertSeverity, minutes: number): string =>
	`${prefix}-slo-${severity}-${windowLabel(minutes)}`;

export const compositeAlarmName = (prefix: string, severity: TAlertSeverity): string =>
	`${prefix}-slo-${severity}`;

export const deploymentGuardName = (prefix: string, minutes: number): string =>
	`${prefix}-deploy-guard-${windowLabel(minutes)}`;

export const createWindowAlarm = (
	scope: Construct,
	id: string,
	errorRatio: TErrorRatio,
	alarmName: string,
	minutes: number,
	threshold: number,
	description: string,
): Alarm =>
	new Alarm(scope, id, {
		alarmName,
		alarmDescription: description,
		metric: errorRatio(Duration.minutes(minutes), alarmName),
		threshold,
		evaluationPeriods: SINGLE_EVALUATION_PERIOD,
		datapointsToAlarm: SINGLE_EVALUATION_PERIOD,
		comparisonOperator: ComparisonOperator.GREATER_THAN_THRESHOLD,
		treatMissingData: TreatMissingData.NOT_BREACHING,
	});

const pairFor = (scope: Construct, props: TSloAlarmProps, alert: TBurnRateAlert): TWindowAlarmPair => {
	const name = (minutes: number): string => windowAlarmName(props.namePrefix, alert.severity, minutes);
	const build = (minutes: number): Alarm =>
		createWindowAlarm(
			scope,
			`Slo${alert.severity}${windowLabel(minutes)}`,
			props.errorRatio,
			name(minutes),
			minutes,
			alert.errorRateThreshold,
			ALARM_DESCRIPTION.BURN_WINDOW,
		);
	return { alert, long: build(alert.longWindowMinutes), short: build(alert.shortWindowMinutes) };
};

const bothWindows = (pair: TWindowAlarmPair): IAlarmRule =>
	AlarmRule.allOf(
		AlarmRule.fromAlarm(pair.long, AlarmState.ALARM),
		AlarmRule.fromAlarm(pair.short, AlarmState.ALARM),
	);

const SEVERITY_DESCRIPTION: Readonly<Record<TAlertSeverity, string>> = {
	[ALERT_SEVERITY.PAGE]: ALARM_DESCRIPTION.PAGE,
	[ALERT_SEVERITY.TICKET]: ALARM_DESCRIPTION.TICKET,
};

export const createSloAlarms = (scope: Construct, props: TSloAlarmProps): TSloAlarms => {
	const alerts = planBurnRateAlerts(props.target, props.policies ?? SRE_WORKBOOK_POLICIES);
	const pairs = A.map(alerts, (alert) => pairFor(scope, props, alert));
	const severities = A.uniq(A.map(pairs, (pair) => pair.alert.severity));
	const composites = A.map(severities, (severity) => {
		const group = A.filter(pairs, (pair) => pair.alert.severity === severity);
		const composite = new CompositeAlarm(scope, `Slo${severity}Composite`, {
			compositeAlarmName: compositeAlarmName(props.namePrefix, severity),
			alarmDescription: SEVERITY_DESCRIPTION[severity],
			alarmRule: AlarmRule.anyOf(...A.map(group, bothWindows)),
		});
		A.forEach(props.actions, (action) => composite.addAlarmAction(action));
		return composite;
	});
	return { pairs, composites };
};

export const createDeploymentGuard = (
	scope: Construct,
	namePrefix: string,
	target: TSloTarget,
	errorRatio: TErrorRatio,
): Alarm => {
	const fastBurn = planBurnRateAlert(target, FAST_BURN_POLICY);
	return createWindowAlarm(
		scope,
		"DeploymentGuard",
		errorRatio,
		deploymentGuardName(namePrefix, fastBurn.shortWindowMinutes),
		fastBurn.shortWindowMinutes,
		fastBurn.errorRateThreshold,
		ALARM_DESCRIPTION.DEPLOYMENT_GUARD,
	);
};
