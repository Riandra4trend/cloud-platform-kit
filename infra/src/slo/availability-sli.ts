import type { Duration } from "aws-cdk-lib";
import { MathExpression, Stats } from "aws-cdk-lib/aws-cloudwatch";
import {
	HttpCodeElb,
	HttpCodeTarget,
	type IApplicationLoadBalancer,
} from "aws-cdk-lib/aws-elasticloadbalancingv2";

export type TErrorRatio = (period: Duration, label: string) => MathExpression;

export const METRIC_ID = {
	REQUESTS: "requests",
	REJECTED: "rejected",
	TARGET_ERRORS: "targeterrors",
	BALANCER_ERRORS: "lberrors",
} as const;

export type TMetricIds = Readonly<Record<keyof typeof METRIC_ID, string>>;

export const metricIds = (minutes: number): TMetricIds => ({
	REQUESTS: `${METRIC_ID.REQUESTS}${minutes}`,
	REJECTED: `${METRIC_ID.REJECTED}${minutes}`,
	TARGET_ERRORS: `${METRIC_ID.TARGET_ERRORS}${minutes}`,
	BALANCER_ERRORS: `${METRIC_ID.BALANCER_ERRORS}${minutes}`,
});

export const errorRatioExpression = (ids: TMetricIds): string => {
	const errors = `FILL(${ids.TARGET_ERRORS}, 0) + FILL(${ids.BALANCER_ERRORS}, 0)`;
	const total = `FILL(${ids.REQUESTS}, 0) + FILL(${ids.REJECTED}, 0)`;
	return `IF((${total}) > 0, (${errors}) / (${total}), 0)`;
};

export const loadBalancerErrorRatio =
	(loadBalancer: IApplicationLoadBalancer): TErrorRatio =>
	(period: Duration, label: string): MathExpression => {
		const options = { period, statistic: Stats.SUM };
		const ids = metricIds(period.toMinutes());
		return new MathExpression({
			expression: errorRatioExpression(ids),
			label,
			period,
			usingMetrics: {
				[ids.REQUESTS]: loadBalancer.metrics.requestCount(options),
				[ids.REJECTED]: loadBalancer.metrics.httpCodeElb(HttpCodeElb.ELB_503_COUNT, options),
				[ids.TARGET_ERRORS]: loadBalancer.metrics.httpCodeTarget(HttpCodeTarget.TARGET_5XX_COUNT, options),
				[ids.BALANCER_ERRORS]: loadBalancer.metrics.httpCodeElb(HttpCodeElb.ELB_5XX_COUNT, options),
			},
		});
	};
