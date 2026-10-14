import { A } from "@mobily/ts-belt";
import { Duration } from "aws-cdk-lib";
import {
	AlarmStatusWidget,
	Dashboard,
	GraphWidget,
	type IAlarm,
	SingleValueWidget,
	Stats,
} from "aws-cdk-lib/aws-cloudwatch";
import type { Construct } from "constructs";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";
import type { TComputeStack } from "../compute/compute-stack";
import type { TDataStack } from "../data/data-stack";

export const DASHBOARD_LABEL = {
	ERROR_RATIO_1H: "Error ratio, 1 hour",
	ERROR_RATIO_5M: "Error ratio, 5 minutes",
	REQUESTS: "Requests",
	LATENCY: "Target response time",
	CPU: "Service CPU",
	MEMORY: "Service memory",
	DATABASE_CPU: "Database CPU",
	CONNECTIONS: "Database connections",
	ALARMS: "Alarms",
} as const;

const WIDTH = { FULL: 24, HALF: 12, THIRD: 8 } as const;
const FIVE_MINUTES = Duration.minutes(5);
const ONE_HOUR = Duration.hours(1);

export const createDashboard = (
	scope: Construct,
	name: string,
	compute: TComputeStack,
	data: TDataStack,
	alarms: ReadonlyArray<IAlarm>,
): Dashboard => {
	const dashboard = new Dashboard(scope, "Dashboard", {
		dashboardName: name,
		defaultInterval: Duration.hours(24),
	});
	const balancer = compute.loadBalancer.metrics;
	dashboard.addWidgets(
		new SingleValueWidget({
			title: RESOURCE_DESCRIPTION.DASHBOARD_TITLE,
			width: WIDTH.FULL,
			metrics: [
				compute.errorRatio(ONE_HOUR, DASHBOARD_LABEL.ERROR_RATIO_1H),
				compute.errorRatio(FIVE_MINUTES, DASHBOARD_LABEL.ERROR_RATIO_5M),
			],
		}),
	);
	dashboard.addWidgets(
		new GraphWidget({
			title: DASHBOARD_LABEL.REQUESTS,
			width: WIDTH.THIRD,
			left: [balancer.requestCount({ period: FIVE_MINUTES, statistic: Stats.SUM })],
		}),
		new GraphWidget({
			title: DASHBOARD_LABEL.LATENCY,
			width: WIDTH.THIRD,
			left: [
				...A.map([Stats.p(50), Stats.p(90), Stats.p(99)], (statistic) =>
					balancer.targetResponseTime({ period: FIVE_MINUTES, statistic }),
				),
			],
		}),
		new GraphWidget({
			title: DASHBOARD_LABEL.CPU,
			width: WIDTH.THIRD,
			left: [compute.service.metricCpuUtilization({ period: FIVE_MINUTES })],
			right: [compute.service.metricMemoryUtilization({ period: FIVE_MINUTES })],
		}),
	);
	dashboard.addWidgets(
		new GraphWidget({
			title: DASHBOARD_LABEL.DATABASE_CPU,
			width: WIDTH.HALF,
			left: [data.database.metricCPUUtilization({ period: FIVE_MINUTES })],
		}),
		new GraphWidget({
			title: DASHBOARD_LABEL.CONNECTIONS,
			width: WIDTH.HALF,
			left: [data.database.metricDatabaseConnections({ period: FIVE_MINUTES })],
		}),
	);
	dashboard.addWidgets(
		new AlarmStatusWidget({ title: DASHBOARD_LABEL.ALARMS, width: WIDTH.FULL, alarms: [...alarms] }),
	);
	return dashboard;
};
