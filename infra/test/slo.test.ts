import { ALERT_SEVERITY } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { SLO_MESSAGE } from "../src/messages/slo/message";
import {
	burnRate,
	detectionSeconds,
	errorBudget,
	errorBudgetMinutes,
	FAST_BURN_POLICY,
	planBurnRateAlerts,
	recommendedShortWindow,
	SRE_WORKBOOK_POLICIES,
	type TBurnRatePolicy,
	type TSloTarget,
	validatePolicy,
} from "../src/slo/burn-rate";
import { cloudWatchWindowIssue, evaluationLimitSeconds } from "../src/slo/cloudwatch-limits";
import { ESloError } from "../src/slo/errors";
import { windowLabel } from "../src/slo/windows";

const THREE_NINES: TSloTarget = { availability: 0.999, periodDays: 30 };

const errorOf = (action: () => unknown): string => {
	try {
		action();
		return "";
	} catch (error) {
		return error instanceof ESloError ? error.message : String(error);
	}
};

describe("multi-window, multi-burn-rate thresholds (SRE workbook, chapter 5)", () => {
	it("derives the workbook's burn rates 14.4, 6 and 1 for a 30-day period", () => {
		expect(A.map(planBurnRateAlerts(THREE_NINES), (alert) => alert.burnRate)).toEqual([14.4, 6, 1]);
	});

	it("turns burn rates into error-ratio thresholds for a 99.9 percent target", () => {
		expect(errorBudget(THREE_NINES)).toBe(0.001);
		expect(A.map(planBurnRateAlerts(THREE_NINES), (alert) => alert.errorRateThreshold)).toEqual([
			0.0144, 0.006, 0.001,
		]);
	});

	it("gives a 30-day, 99.9 percent SLO an error budget of 43.2 minutes", () => {
		expect(errorBudgetMinutes(THREE_NINES)).toBe(43.2);
		expect(errorBudgetMinutes({ availability: 0.995, periodDays: 30 })).toBe(216);
	});

	it("scales thresholds with the target: 99.5 percent pages at a 7.2 percent error ratio", () => {
		const [fast] = planBurnRateAlerts({ availability: 0.995, periodDays: 30 });
		expect(fast?.errorRateThreshold).toBe(0.072);
	});

	it("keeps the burn rate tied to the period: a 28-day SLO burns 2 percent in an hour at 13.44", () => {
		expect(burnRate({ availability: 0.999, periodDays: 28 }, FAST_BURN_POLICY)).toBe(13.44);
	});

	it("estimates how long a total outage takes to trip each long window", () => {
		expect(A.map(planBurnRateAlerts(THREE_NINES), (alert) => alert.detectionSeconds)).toEqual([
			51.84, 129.6, 259.2,
		]);
		expect(detectionSeconds(0.5, 10)).toBe(300);
	});

	it("pairs each long window with a short window one twelfth its length", () => {
		A.forEach(SRE_WORKBOOK_POLICIES, (policy) => {
			expect(recommendedShortWindow(policy.longWindowMinutes)).toBe(policy.shortWindowMinutes);
		});
		expect(A.map(SRE_WORKBOOK_POLICIES, (policy) => policy.severity)).toEqual([
			ALERT_SEVERITY.PAGE,
			ALERT_SEVERITY.PAGE,
			ALERT_SEVERITY.TICKET,
		]);
	});

	it("refuses a target where the fast burn rate could never be reached", () => {
		expect(errorOf(() => planBurnRateAlerts({ availability: 0.9, periodDays: 30 }))).toBe(
			SLO_MESSAGE.BURN_RATE_UNREACHABLE,
		);
	});

	it("validates targets, budget shares and window order", () => {
		expect(errorOf(() => planBurnRateAlerts({ availability: 1, periodDays: 30 }))).toBe(
			SLO_MESSAGE.TARGET_OUT_OF_RANGE,
		);
		expect(errorOf(() => planBurnRateAlerts({ availability: 0.999, periodDays: 0 }))).toBe(
			SLO_MESSAGE.PERIOD_INVALID,
		);
		const backwards: TBurnRatePolicy = { ...FAST_BURN_POLICY, shortWindowMinutes: 90 };
		expect(errorOf(() => validatePolicy(THREE_NINES, backwards))).toBe(SLO_MESSAGE.SHORT_WINDOW_NOT_SHORTER);
		const spendAll: TBurnRatePolicy = { ...FAST_BURN_POLICY, budgetConsumed: 1.5 };
		expect(errorOf(() => validatePolicy(THREE_NINES, spendAll))).toBe(SLO_MESSAGE.BUDGET_SHARE_INVALID);
	});

	it("encodes CloudWatch's alarm limits: whole minutes, one day below an hour, seven days above", () => {
		expect(cloudWatchWindowIssue(0.5)).toBe(SLO_MESSAGE.PERIOD_NOT_MINUTES);
		expect(cloudWatchWindowIssue(4320)).toBeNull();
		expect(cloudWatchWindowIssue(14_400)).toBe(SLO_MESSAGE.WINDOW_BEYOND_CLOUDWATCH);
		expect(evaluationLimitSeconds(300)).toBe(86_400);
		expect(evaluationLimitSeconds(3600)).toBe(604_800);
		const tooLong: TBurnRatePolicy = {
			...FAST_BURN_POLICY,
			longWindowMinutes: 14_400,
			shortWindowMinutes: 1200,
		};
		expect(errorOf(() => validatePolicy({ availability: 0.999, periodDays: 30 }, tooLong))).toBe(
			SLO_MESSAGE.WINDOW_BEYOND_CLOUDWATCH,
		);
	});

	it("labels windows the way the alarm names read", () => {
		expect(A.map([5, 30, 60, 360, 4320], windowLabel)).toEqual(["5m", "30m", "1h", "6h", "3d"]);
	});
});
