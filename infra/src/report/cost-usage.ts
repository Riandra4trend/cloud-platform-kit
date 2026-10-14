import { PRICE_FILE_STATUS, type TCost, type TCostLine, type TEnvironmentFacts } from "@cpk/contracts";
import { A, D } from "@mobily/ts-belt";
import { allResources, ofType, type TSynthesizedStack } from "./assembly-reader";
import { CFN_TYPE } from "./cfn-types";
import { priceFileStatus, type TPriceFile } from "./price-file";
import { propertyOf } from "./template-values";

export const HOURS_PER_MONTH = 730;
const MIB_PER_GIB = 1024;
const CPU_UNITS_PER_VCPU = 1024;
const MULTI_AZ_COPIES = 2;
const ROUNDING = 100;

export const PRICE_KEY = {
	NAT_HOUR: "nat-gateway-hour",
	ENDPOINT_HOUR: "interface-endpoint-hour",
	VCPU_HOUR: "fargate-vcpu-hour",
	GB_HOUR: "fargate-gb-hour",
	RDS_HOUR: "rds-instance-hour",
	RDS_STORAGE: "rds-storage-gb-month",
	ALB_HOUR: "alb-hour",
	KMS_KEY: "kms-key-month",
	SECRET: "secret-month",
	ALARM: "alarm-month",
	COMPOSITE_ALARM: "composite-alarm-month",
	WEB_ACL: "waf-web-acl-month",
	WAF_RULE: "waf-rule-month",
} as const;

export const COST_UNIT = { HOUR: "hour", GB_MONTH: "GB-month", MONTH: "month" } as const;
const TEMPLATE_SOURCE = "synthesized template";

type TUsage = { item: string; unit: string; quantity: number };

const round = (value: number): number => Math.round(value * ROUNDING) / ROUNDING;

export const usageOf = (
	facts: TEnvironmentFacts,
	stacks: ReadonlyArray<TSynthesizedStack>,
): ReadonlyArray<TUsage> => {
	const resources = allResources(stacks);
	const databaseCopies = facts.multiAz ? MULTI_AZ_COPIES : 1;
	const webAcl = A.head(ofType(resources, CFN_TYPE.WEB_ACL)) ?? undefined;
	const wafRules = (propertyOf(webAcl, "Rules") as ReadonlyArray<unknown> | undefined)?.length ?? 0;
	return [
		{ item: PRICE_KEY.NAT_HOUR, unit: COST_UNIT.HOUR, quantity: facts.natGateways * HOURS_PER_MONTH },
		{
			item: PRICE_KEY.ENDPOINT_HOUR,
			unit: COST_UNIT.HOUR,
			quantity: A.length(facts.interfaceEndpoints) * facts.interfaceEndpointSubnets * HOURS_PER_MONTH,
		},
		{
			item: PRICE_KEY.VCPU_HOUR,
			unit: COST_UNIT.HOUR,
			quantity: (facts.desiredTasks * facts.taskCpu * HOURS_PER_MONTH) / CPU_UNITS_PER_VCPU,
		},
		{
			item: PRICE_KEY.GB_HOUR,
			unit: COST_UNIT.HOUR,
			quantity: (facts.desiredTasks * facts.taskMemoryMiB * HOURS_PER_MONTH) / MIB_PER_GIB,
		},
		{
			item: `${PRICE_KEY.RDS_HOUR}:${facts.databaseInstanceClass}`,
			unit: COST_UNIT.HOUR,
			quantity: databaseCopies * HOURS_PER_MONTH,
		},
		{
			item: PRICE_KEY.RDS_STORAGE,
			unit: COST_UNIT.GB_MONTH,
			quantity: facts.databaseStorageGiB * databaseCopies,
		},
		{ item: PRICE_KEY.ALB_HOUR, unit: COST_UNIT.HOUR, quantity: HOURS_PER_MONTH },
		{ item: PRICE_KEY.KMS_KEY, unit: COST_UNIT.MONTH, quantity: facts.customerManagedKeys },
		{ item: PRICE_KEY.SECRET, unit: COST_UNIT.MONTH, quantity: A.length(ofType(resources, CFN_TYPE.SECRET)) },
		{ item: PRICE_KEY.ALARM, unit: COST_UNIT.MONTH, quantity: A.length(ofType(resources, CFN_TYPE.ALARM)) },
		{
			item: PRICE_KEY.COMPOSITE_ALARM,
			unit: COST_UNIT.MONTH,
			quantity: A.length(ofType(resources, CFN_TYPE.COMPOSITE_ALARM)),
		},
		{
			item: PRICE_KEY.WEB_ACL,
			unit: COST_UNIT.MONTH,
			quantity: A.length(ofType(resources, CFN_TYPE.WEB_ACL)),
		},
		{ item: PRICE_KEY.WAF_RULE, unit: COST_UNIT.MONTH, quantity: wafRules },
	];
};

const priced = (usage: TUsage, prices: TPriceFile["prices"]): TCostLine => {
	const unitPrice = D.get(prices, usage.item) ?? null;
	return {
		item: usage.item,
		unit: usage.unit,
		monthlyQuantity: round(usage.quantity),
		unitPrice,
		monthlyCost: unitPrice === null ? null : round(unitPrice * usage.quantity),
		source: TEMPLATE_SOURCE,
	};
};

export const costEstimate = (
	facts: TEnvironmentFacts,
	stacks: ReadonlyArray<TSynthesizedStack>,
	prices: TPriceFile,
): TCost => {
	const usage = usageOf(facts, stacks);
	const status = priceFileStatus(
		prices,
		A.map(usage, (line) => line.item),
	);
	const lines = A.map(usage, (line) => priced(line, prices.prices));
	return {
		currency: prices.currency,
		priceFileStatus: status,
		hoursPerMonth: HOURS_PER_MONTH,
		lines: [...lines],
		monthlyTotal:
			status === PRICE_FILE_STATUS.COMPLETE
				? round(A.reduce(lines, 0, (total, line) => total + (line.monthlyCost ?? 0)))
				: null,
	};
};
