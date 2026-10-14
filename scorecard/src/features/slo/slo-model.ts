import { ALERT_SEVERITY, type TAlertSeverity, type TSloAlarm } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import { SLO_MESSAGE } from "../../messages/slo/message";

export const severityLabel = (severity: TAlertSeverity): string =>
	match(severity)
		.with(ALERT_SEVERITY.PAGE, () => SLO_MESSAGE.PAGE)
		.with(ALERT_SEVERITY.TICKET, () => SLO_MESSAGE.TICKET)
		.exhaustive();

export const thresholdsMatch = (alarm: TSloAlarm): boolean =>
	A.length(alarm.synthesizedThresholds) === 2 &&
	A.every(alarm.synthesizedThresholds, (threshold) => threshold === alarm.errorRateThreshold);

export const CHART = {
	WIDTH: 640,
	ROW_HEIGHT: 46,
	LEFT: 150,
	RIGHT: 16,
	TOP: 12,
	AXIS: 28,
	MIN_MINUTES: 1,
	MAX_MINUTES: 7200,
} as const;

export const AXIS_TICKS: ReadonlyArray<number> = [5, 30, 60, 360, 1440, 4320];

export const xOf = (minutes: number): number => {
	const span = Math.log10(CHART.MAX_MINUTES) - Math.log10(CHART.MIN_MINUTES);
	const share = (Math.log10(minutes) - Math.log10(CHART.MIN_MINUTES)) / span;
	return CHART.LEFT + share * (CHART.WIDTH - CHART.LEFT - CHART.RIGHT);
};

export const chartHeight = (rows: number): number => CHART.TOP + rows * CHART.ROW_HEIGHT + CHART.AXIS;
