import { ALERT_SEVERITY, type TAlertSeverity } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { SLO_MESSAGE } from "../messages/slo/message";
import { cloudWatchWindowIssue } from "./cloudwatch-limits";
import { ESloError } from "./errors";

export type TSloTarget = {
	availability: number;
	periodDays: number;
};

export type TBurnRatePolicy = {
	severity: TAlertSeverity;
	budgetConsumed: number;
	longWindowMinutes: number;
	shortWindowMinutes: number;
};

export type TBurnRateAlert = TBurnRatePolicy & {
	burnRate: number;
	errorRateThreshold: number;
	detectionSeconds: number;
	resetMinutes: number;
};

export const MINUTES_PER_DAY = 1440;
export const SECONDS_PER_MINUTE = 60;
export const SHORT_WINDOW_DIVISOR = 12;
const SIGNIFICANT_DIGITS = 10;

export const FAST_BURN_POLICY: TBurnRatePolicy = {
	severity: ALERT_SEVERITY.PAGE,
	budgetConsumed: 0.02,
	longWindowMinutes: 60,
	shortWindowMinutes: 5,
};

export const SLOW_BURN_POLICY: TBurnRatePolicy = {
	severity: ALERT_SEVERITY.PAGE,
	budgetConsumed: 0.05,
	longWindowMinutes: 360,
	shortWindowMinutes: 30,
};

export const TICKET_POLICY: TBurnRatePolicy = {
	severity: ALERT_SEVERITY.TICKET,
	budgetConsumed: 0.1,
	longWindowMinutes: 4320,
	shortWindowMinutes: 360,
};

export const SRE_WORKBOOK_POLICIES: ReadonlyArray<TBurnRatePolicy> = [
	FAST_BURN_POLICY,
	SLOW_BURN_POLICY,
	TICKET_POLICY,
];

const tidy = (value: number): number => Number(value.toPrecision(SIGNIFICANT_DIGITS));

export const periodMinutes = (target: TSloTarget): number => target.periodDays * MINUTES_PER_DAY;

export const errorBudget = (target: TSloTarget): number => tidy(1 - target.availability);

export const errorBudgetMinutes = (target: TSloTarget): number =>
	tidy(errorBudget(target) * periodMinutes(target));

export const burnRate = (target: TSloTarget, policy: TBurnRatePolicy): number =>
	tidy((policy.budgetConsumed * periodMinutes(target)) / policy.longWindowMinutes);

export const errorRateThreshold = (target: TSloTarget, policy: TBurnRatePolicy): number =>
	tidy(burnRate(target, policy) * errorBudget(target));

export const detectionSeconds = (threshold: number, windowMinutes: number): number =>
	tidy(threshold * windowMinutes * SECONDS_PER_MINUTE);

export const validateTarget = (target: TSloTarget): void => {
	if (!(target.availability > 0 && target.availability < 1)) {
		throw new ESloError(SLO_MESSAGE.TARGET_OUT_OF_RANGE, String(target.availability));
	}
	if (!(Number.isInteger(target.periodDays) && target.periodDays > 0)) {
		throw new ESloError(SLO_MESSAGE.PERIOD_INVALID, String(target.periodDays));
	}
};

export const validatePolicy = (target: TSloTarget, policy: TBurnRatePolicy): void => {
	if (!(policy.budgetConsumed > 0 && policy.budgetConsumed <= 1)) {
		throw new ESloError(SLO_MESSAGE.BUDGET_SHARE_INVALID, String(policy.budgetConsumed));
	}
	if (policy.shortWindowMinutes >= policy.longWindowMinutes) {
		throw new ESloError(SLO_MESSAGE.SHORT_WINDOW_NOT_SHORTER, `${policy.shortWindowMinutes}`);
	}
	if (policy.longWindowMinutes > periodMinutes(target)) {
		throw new ESloError(SLO_MESSAGE.WINDOW_LONGER_THAN_PERIOD, `${policy.longWindowMinutes}`);
	}
	const windowIssue =
		cloudWatchWindowIssue(policy.longWindowMinutes) ?? cloudWatchWindowIssue(policy.shortWindowMinutes);
	if (windowIssue !== null) {
		throw new ESloError(windowIssue, `${policy.longWindowMinutes}/${policy.shortWindowMinutes}`);
	}
	if (errorRateThreshold(target, policy) >= 1) {
		throw new ESloError(SLO_MESSAGE.BURN_RATE_UNREACHABLE, `${burnRate(target, policy)}`);
	}
};

export const planBurnRateAlert = (target: TSloTarget, policy: TBurnRatePolicy): TBurnRateAlert => {
	validateTarget(target);
	validatePolicy(target, policy);
	const threshold = errorRateThreshold(target, policy);
	return {
		...policy,
		burnRate: burnRate(target, policy),
		errorRateThreshold: threshold,
		detectionSeconds: detectionSeconds(threshold, policy.longWindowMinutes),
		resetMinutes: policy.shortWindowMinutes,
	};
};

export const planBurnRateAlerts = (
	target: TSloTarget,
	policies: ReadonlyArray<TBurnRatePolicy> = SRE_WORKBOOK_POLICIES,
): ReadonlyArray<TBurnRateAlert> => A.map(policies, (policy) => planBurnRateAlert(target, policy));

export const recommendedShortWindow = (longWindowMinutes: number): number =>
	longWindowMinutes / SHORT_WINDOW_DIVISOR;
