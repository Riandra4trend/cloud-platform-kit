import { A, D } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { errorRatioExpression, metricIds } from "../src/slo/availability-sli";
import { rawTemplate, report, resourcesOfType } from "./support/assembly";

type TAlarm = {
	AlarmName: string;
	Threshold: number;
	ComparisonOperator: string;
	EvaluationPeriods: number;
	TreatMissingData: string;
	AlarmActions?: ReadonlyArray<unknown>;
	Metrics: ReadonlyArray<{
		Id: string;
		Expression?: string;
		MetricStat?: { Period: number; Metric: { MetricName: string } };
	}>;
};

const alarms = (): ReadonlyArray<TAlarm> =>
	resourcesOfType("prod", "observability", "AWS::CloudWatch::Alarm") as unknown as ReadonlyArray<TAlarm>;
const named = (name: string): TAlarm | undefined =>
	A.find(alarms(), (alarm) => alarm.AlarmName === name) ?? undefined;

const WINDOWS = [
	["cpk-prod-slo-page-1h", 0.0144, 3600],
	["cpk-prod-slo-page-5m", 0.0144, 300],
	["cpk-prod-slo-page-6h", 0.006, 21_600],
	["cpk-prod-slo-page-30m", 0.006, 1800],
	["cpk-prod-slo-ticket-3d", 0.001, 259_200],
	["cpk-prod-slo-ticket-6h", 0.001, 21_600],
] as const;

describe("SLO burn-rate alarms for the reference service", () => {
	it("creates one alarm per window with the planned threshold and period", () => {
		A.forEach(WINDOWS, ([name, threshold, period]) => {
			const alarm = named(name);
			expect(alarm, name).toBeDefined();
			expect(alarm?.Threshold).toBe(threshold);
			expect(alarm?.ComparisonOperator).toBe("GreaterThanThreshold");
			expect(alarm?.EvaluationPeriods).toBe(1);
			expect(alarm?.TreatMissingData).toBe("notBreaching");
			A.forEach(
				A.filter(alarm?.Metrics ?? [], (metric) => metric.MetricStat !== undefined),
				(metric) => expect(metric.MetricStat?.Period).toBe(period),
			);
		});
	});

	it("measures availability at the load balancer, counting its own 5xx and the 503s that never reach a target", () => {
		const alarm = named("cpk-prod-slo-page-1h");
		const expression = A.find(alarm?.Metrics ?? [], (metric) => metric.Expression !== undefined)?.Expression;
		expect(expression).toBe(errorRatioExpression(metricIds(60)));
		const metricNames = A.map(
			A.filter(alarm?.Metrics ?? [], (metric) => metric.MetricStat !== undefined),
			(metric) => metric.MetricStat?.Metric.MetricName,
		);
		expect([...metricNames].sort()).toEqual(
			[
				"HTTPCode_ELB_503_Count",
				"HTTPCode_ELB_5XX_Count",
				"HTTPCode_Target_5XX_Count",
				"RequestCount",
			].sort(),
		);
	});

	it("pages only when both windows of a pair burn, through composite alarms wired to the alert topic", () => {
		const composites = resourcesOfType("prod", "observability", "AWS::CloudWatch::CompositeAlarm");
		expect([...A.map(composites, (composite) => composite.AlarmName)].sort()).toEqual([
			"cpk-prod-slo-page",
			"cpk-prod-slo-ticket",
		]);
		A.forEach(composites, (composite) => {
			expect(JSON.stringify(composite.AlarmRule)).toContain("AND");
			expect(composite.AlarmActions).toHaveLength(1);
		});
		A.forEach(WINDOWS, ([name]) => {
			expect(named(name)?.AlarmActions ?? []).toEqual([]);
		});
	});

	it("reuses the fast-burn short window as the ECS deployment guard", () => {
		const compute = rawTemplate("prod", "compute");
		const guard = A.find(
			D.values(compute.Resources),
			(resource) => resource.Type === "AWS::CloudWatch::Alarm",
		)?.Properties as unknown as TAlarm;
		expect(guard.AlarmName).toBe("cpk-prod-deploy-guard-5m");
		expect(guard.Threshold).toBe(0.0144);
		const slo = A.find(report().environments, (environment) => environment.name === "prod")?.slo;
		expect(slo?.deploymentGuard).toEqual({
			alarm: "cpk-prod-deploy-guard-5m",
			threshold: 0.0144,
			periodSeconds: 300,
		});
	});

	it("reports the synthesized thresholds next to the planned ones", () => {
		const slo = A.find(report().environments, (environment) => environment.name === "prod")?.slo;
		A.forEach(slo?.alarms ?? [], (alarm) => {
			expect(alarm.synthesizedThresholds).toEqual([alarm.errorRateThreshold, alarm.errorRateThreshold]);
		});
		expect(slo?.errorBudgetMinutes).toBe(43.2);
	});
});
