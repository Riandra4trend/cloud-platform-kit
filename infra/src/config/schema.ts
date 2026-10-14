import { ENVIRONMENT_NAMES, LOCK_MODE, REGION_BASIS, WAF_MODE } from "@cpk/contracts";
import { z } from "zod";
import { AWS_REGION } from "./regions";

const ACCOUNT_ID = /^\d{12}$/;
const CIDR_BLOCK = /^(?:\d{1,3}\.){3}\d{1,3}\/(?:1[6-9]|2[0-4])$/;
const REGION_CODE = /^[a-z]{2}(?:-[a-z]+)+-\d$/;
const ACM_CERTIFICATE_ARN = /^arn:aws:acm:[a-z0-9-]+:\d{12}:certificate\/[0-9a-f-]{36}$/;
const GITHUB_REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const IMAGE_TAG = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/;
const INSTANCE_PART = /^[a-z0-9]+$/;
const TAG_VALUE = /^[a-z0-9-]+$/;

export const LOG_RETENTION_DAYS = [
	1, 3, 5, 7, 14, 30, 60, 90, 120, 150, 180, 365, 400, 545, 731, 1096, 1827, 2192, 2557, 2922, 3288, 3653,
] as const;
export const FARGATE_CPU_UNITS = [256, 512, 1024, 2048, 4096] as const;
export const CDN_PRICE_CLASS = {
	NORTH_AMERICA_EUROPE: "PriceClass_100",
	WITH_ASIA: "PriceClass_200",
	ALL: "PriceClass_All",
} as const;

const logRetentionSchema = z
	.number()
	.int()
	.refine((days) => (LOG_RETENTION_DAYS as ReadonlyArray<number>).includes(days));

export const regionApprovalSchema = z.object({
	region: z.string().regex(REGION_CODE),
	basis: z.enum([REGION_BASIS.DOMESTIC, REGION_BASIS.TRANSFER_APPROVED]),
	reference: z.string().min(12).nullable(),
});

const networkSchema = z.object({
	cidr: z.string().regex(CIDR_BLOCK),
	natGateways: z.number().int().min(1).max(3),
	interfaceEndpointAzCount: z.number().int().min(1).max(3),
	flowLogRetentionDays: logRetentionSchema,
});

const dataSchema = z.object({
	instanceClass: z.string().regex(INSTANCE_PART),
	instanceSize: z.string().regex(INSTANCE_PART),
	allocatedStorageGiB: z.number().int().min(20).max(65_536),
	maxAllocatedStorageGiB: z.number().int().min(20).max(65_536),
	multiAz: z.boolean(),
	deletionProtection: z.boolean(),
	backupRetentionDays: z.number().int().min(1).max(35),
	performanceInsights: z.boolean(),
});

const computeSchema = z.object({
	cpu: z
		.number()
		.int()
		.refine((units) => (FARGATE_CPU_UNITS as ReadonlyArray<number>).includes(units)),
	memoryMiB: z.number().int().min(512).max(30_720),
	desiredCount: z.number().int().min(1).max(50),
	minCapacity: z.number().int().min(1).max(50),
	maxCapacity: z.number().int().min(1).max(100),
	cpuTargetPercent: z.number().int().min(20).max(90),
	requestsPerTarget: z.number().int().min(10).max(100_000),
	imageTag: z.string().regex(IMAGE_TAG),
	certificateArn: z.string().regex(ACM_CERTIFICATE_ARN),
	wafMode: z.enum([WAF_MODE.COUNT, WAF_MODE.BLOCK]),
	rateLimitPerFiveMinutes: z.number().int().min(100).max(2_000_000),
	collectorImage: z.string().min(1),
	logRetentionDays: logRetentionSchema,
});

const edgeSchema = z.object({
	priceClass: z.enum([CDN_PRICE_CLASS.NORTH_AMERICA_EUROPE, CDN_PRICE_CLASS.WITH_ASIA, CDN_PRICE_CLASS.ALL]),
	certificateArn: z.string().regex(ACM_CERTIFICATE_ARN).nullable(),
	domainNames: z.array(z.string().min(3)),
});

const securitySchema = z.object({
	guardDuty: z.boolean(),
	trailLockMode: z.enum([LOCK_MODE.GOVERNANCE, LOCK_MODE.COMPLIANCE]),
	trailRetentionDays: z.number().int().min(1).max(3650),
	githubRepository: z.string().regex(GITHUB_REPOSITORY),
	deployEnvironment: z.string().regex(TAG_VALUE),
});

export const recoverySchema = z.object({
	region: z.string().regex(REGION_CODE),
	copyRetentionDays: z.number().int().min(7).max(3650),
});

const observabilitySchema = z.object({
	availabilityTarget: z.number().min(0.9).max(0.9999),
	sloPeriodDays: z.number().int().min(7).max(90),
	alertEmails: z.array(z.email()),
});

export const environmentShapeSchema = z.object({
	name: z.enum(ENVIRONMENT_NAMES),
	account: z.string().regex(ACCOUNT_ID),
	region: z.literal(AWS_REGION.JAKARTA),
	availabilityZones: z.array(z.string()).length(3),
	approvedRegions: z.array(regionApprovalSchema).min(1),
	tags: z.object({
		project: z.string().regex(TAG_VALUE),
		owner: z.string().regex(TAG_VALUE),
		costCenter: z.string().regex(TAG_VALUE),
	}),
	network: networkSchema,
	data: dataSchema,
	compute: computeSchema,
	edge: edgeSchema,
	security: securitySchema,
	observability: observabilitySchema,
	recovery: recoverySchema.nullable(),
});

export type TEnvironmentShape = z.infer<typeof environmentShapeSchema>;
export type TRegionApproval = z.infer<typeof regionApprovalSchema>;
export type TRecovery = z.infer<typeof recoverySchema>;
