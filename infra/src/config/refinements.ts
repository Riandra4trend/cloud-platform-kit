import { ENVIRONMENT_NAME, LOCK_MODE, REGION_BASIS } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import type { z } from "zod";
import { CONFIG_MESSAGE } from "../messages/config/message";
import { CLOUDFRONT_CERTIFICATE_REGION, INDONESIAN_REGIONS } from "./regions";
import type { TEnvironmentShape } from "./schema";

type TIssuePath = ReadonlyArray<string | number>;

type TRule = {
	violated: (config: TEnvironmentShape) => boolean;
	path: TIssuePath;
	message: string;
};

const ARN_REGION_INDEX = 3;
const CUSTOM_ISSUE = "custom" as const;
const PROD_NAT_GATEWAYS = 3;
const PROD_MIN_TASKS = 2;

export const fargateMemoryOptions = (cpu: number): ReadonlyArray<number> =>
	match(cpu)
		.with(256, () => [512, 1024, 2048])
		.with(512, () => A.rangeBy(1024, 4096, 1024))
		.with(1024, () => A.rangeBy(2048, 8192, 1024))
		.with(2048, () => A.rangeBy(4096, 16_384, 1024))
		.with(4096, () => A.rangeBy(8192, 30_720, 1024))
		.otherwise(() => []);

export const arnRegion = (arn: string): string => arn.split(":")[ARN_REGION_INDEX] ?? "";

const isProduction = (config: TEnvironmentShape): boolean => config.name === ENVIRONMENT_NAME.PROD;

const RULES: ReadonlyArray<TRule> = [
	{
		violated: (c) => A.some(c.availabilityZones, (zone) => !zone.startsWith(c.region)),
		path: ["availabilityZones"],
		message: CONFIG_MESSAGE.AZ_OUTSIDE_REGION,
	},
	{
		violated: (c) => new Set(c.availabilityZones).size !== A.length(c.availabilityZones),
		path: ["availabilityZones"],
		message: CONFIG_MESSAGE.AZ_DUPLICATE,
	},
	{
		violated: (c) => !A.some(c.approvedRegions, (approval) => approval.region === c.region),
		path: ["approvedRegions"],
		message: CONFIG_MESSAGE.PRIMARY_NOT_APPROVED,
	},
	{
		violated: (c) =>
			c.compute.minCapacity > c.compute.desiredCount || c.compute.desiredCount > c.compute.maxCapacity,
		path: ["compute", "desiredCount"],
		message: CONFIG_MESSAGE.CAPACITY_ORDER,
	},
	{
		violated: (c) => !A.includes(fargateMemoryOptions(c.compute.cpu), c.compute.memoryMiB),
		path: ["compute", "memoryMiB"],
		message: CONFIG_MESSAGE.FARGATE_MEMORY,
	},
	{
		violated: (c) => c.data.maxAllocatedStorageGiB < c.data.allocatedStorageGiB,
		path: ["data", "maxAllocatedStorageGiB"],
		message: CONFIG_MESSAGE.STORAGE_ORDER,
	},
	{
		violated: (c) => isProduction(c) && !c.data.multiAz,
		path: ["data", "multiAz"],
		message: CONFIG_MESSAGE.PROD_MULTI_AZ,
	},
	{
		violated: (c) => isProduction(c) && !c.data.deletionProtection,
		path: ["data", "deletionProtection"],
		message: CONFIG_MESSAGE.PROD_DELETION_PROTECTION,
	},
	{
		violated: (c) => isProduction(c) && c.network.natGateways !== PROD_NAT_GATEWAYS,
		path: ["network", "natGateways"],
		message: CONFIG_MESSAGE.PROD_NAT_PER_AZ,
	},
	{
		violated: (c) => isProduction(c) && c.compute.minCapacity < PROD_MIN_TASKS,
		path: ["compute", "minCapacity"],
		message: CONFIG_MESSAGE.PROD_MIN_TASKS,
	},
	{
		violated: (c) => isProduction(c) && c.security.trailLockMode !== LOCK_MODE.COMPLIANCE,
		path: ["security", "trailLockMode"],
		message: CONFIG_MESSAGE.PROD_TRAIL_COMPLIANCE,
	},
	{
		violated: (c) =>
			c.edge.certificateArn !== null && arnRegion(c.edge.certificateArn) !== CLOUDFRONT_CERTIFICATE_REGION,
		path: ["edge", "certificateArn"],
		message: CONFIG_MESSAGE.EDGE_CERTIFICATE_REGION,
	},
	{
		violated: (c) => arnRegion(c.compute.certificateArn) !== c.region,
		path: ["compute", "certificateArn"],
		message: CONFIG_MESSAGE.LOAD_BALANCER_CERTIFICATE_REGION,
	},
	{
		violated: (c) => c.recovery !== null && c.recovery.region === c.region,
		path: ["recovery", "region"],
		message: CONFIG_MESSAGE.RECOVERY_SAME_REGION,
	},
	{
		violated: (c) => !A.isEmpty(c.edge.domainNames) && c.edge.certificateArn === null,
		path: ["edge", "domainNames"],
		message: CONFIG_MESSAGE.EDGE_DOMAINS_NEED_CERTIFICATE,
	},
];

const approvalIssues = (config: TEnvironmentShape): ReadonlyArray<Omit<TRule, "violated">> =>
	A.flat(
		A.mapWithIndex(config.approvedRegions, (index, approval) =>
			match(approval)
				.when(
					(a) => a.basis === REGION_BASIS.DOMESTIC && !INDONESIAN_REGIONS.has(a.region),
					() => [
						{ path: ["approvedRegions", index, "basis"], message: CONFIG_MESSAGE.DOMESTIC_OUTSIDE_INDONESIA },
					],
				)
				.when(
					(a) => a.basis === REGION_BASIS.TRANSFER_APPROVED && a.reference === null,
					() => [
						{
							path: ["approvedRegions", index, "reference"],
							message: CONFIG_MESSAGE.TRANSFER_WITHOUT_REFERENCE,
						},
					],
				)
				.otherwise(() => []),
		),
	);

export const checkEnvironmentRules = (config: TEnvironmentShape, ctx: z.RefinementCtx): void => {
	const broken = A.filter(RULES, (rule) => rule.violated(config));
	A.forEach([...broken, ...approvalIssues(config)], (issue) => {
		ctx.addIssue({ code: CUSTOM_ISSUE, path: [...issue.path], message: issue.message });
	});
};
