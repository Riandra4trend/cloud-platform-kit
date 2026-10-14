import { z } from "zod";
import {
	ALERT_SEVERITY,
	DATA_CLASSIFICATIONS,
	ENVIRONMENT_NAMES,
	PRICE_FILE_STATUSES,
	RESOURCE_CATEGORIES,
} from "../domain";
import { outcomeCountsSchema, policySchema, residencySchema } from "./check-schema";

const factValueSchema = z.union([z.string(), z.number(), z.boolean()]);

export const resourceSchema = z.object({
	stack: z.string().min(1),
	logicalId: z.string().min(1),
	path: z.string().min(1),
	type: z.string().min(1),
	category: z.enum(RESOURCE_CATEGORIES),
	classification: z.enum(DATA_CLASSIFICATIONS).nullable(),
	facts: z.record(z.string(), factValueSchema),
	checks: outcomeCountsSchema,
});
export type TResource = z.infer<typeof resourceSchema>;

export const stackSchema = z.object({
	name: z.string().min(1),
	category: z.enum(RESOURCE_CATEGORIES),
	account: z.string().min(1),
	region: z.string().min(1),
	resourceCount: z.number().int().nonnegative(),
	terminationProtection: z.boolean(),
});
export type TStack = z.infer<typeof stackSchema>;

export const environmentFactsSchema = z.object({
	availabilityZones: z.array(z.string()),
	natGateways: z.number().int().nonnegative(),
	interfaceEndpoints: z.array(z.string()),
	gatewayEndpoints: z.array(z.string()),
	interfaceEndpointSubnets: z.number().int().nonnegative(),
	databaseEngine: z.string(),
	databaseEngineVersion: z.string(),
	databaseInstanceClass: z.string(),
	databaseStorageGiB: z.number().nonnegative(),
	multiAz: z.boolean(),
	databaseDeletionProtection: z.boolean(),
	loadBalancerDeletionProtection: z.boolean(),
	backupRetentionDays: z.number().int().nonnegative(),
	taskCpu: z.number().int().nonnegative(),
	taskMemoryMiB: z.number().int().nonnegative(),
	desiredTasks: z.number().int().nonnegative(),
	minTasks: z.number().int().nonnegative(),
	maxTasks: z.number().int().nonnegative(),
	cpuTargetPercent: z.number().nonnegative(),
	requestsPerTarget: z.number().nonnegative(),
	circuitBreakerRollback: z.boolean(),
	deploymentAlarms: z.number().int().nonnegative(),
	wafMode: z.string(),
	wafRuleGroups: z.array(z.string()),
	guardDuty: z.boolean(),
	trailLockMode: z.string(),
	trailRetentionDays: z.number().int().nonnegative(),
	customerManagedKeys: z.number().int().nonnegative(),
	cdnPriceClass: z.string(),
	logRetentionDays: z.number().int().nonnegative(),
	recoveryRegion: z.string().nullable(),
	recoveryCopyRetentionDays: z.number().int().nonnegative().nullable(),
});
export type TEnvironmentFacts = z.infer<typeof environmentFactsSchema>;

export const sloAlarmSchema = z.object({
	severity: z.enum([ALERT_SEVERITY.PAGE, ALERT_SEVERITY.TICKET]),
	longWindowMinutes: z.number().positive(),
	shortWindowMinutes: z.number().positive(),
	burnRate: z.number().positive(),
	errorRateThreshold: z.number().positive(),
	budgetConsumedPercent: z.number().positive(),
	detectionSecondsAtFullOutage: z.number().nonnegative(),
	longAlarm: z.string(),
	shortAlarm: z.string(),
	synthesizedThresholds: z.array(z.number()),
});
export type TSloAlarm = z.infer<typeof sloAlarmSchema>;

export const sloSchema = z.object({
	availabilityTarget: z.number().gt(0).lt(1),
	periodDays: z.number().int().positive(),
	errorBudgetMinutes: z.number().positive(),
	alarms: z.array(sloAlarmSchema),
	compositeAlarms: z.array(
		z.object({
			name: z.string(),
			severity: z.enum([ALERT_SEVERITY.PAGE, ALERT_SEVERITY.TICKET]),
			rule: z.string(),
		}),
	),
	deploymentGuard: z.object({ alarm: z.string(), threshold: z.number(), periodSeconds: z.number() }),
});
export type TSlo = z.infer<typeof sloSchema>;

export const costLineSchema = z.object({
	item: z.string().min(1),
	unit: z.string().min(1),
	monthlyQuantity: z.number().nonnegative(),
	unitPrice: z.number().nonnegative().nullable(),
	monthlyCost: z.number().nonnegative().nullable(),
	source: z.string(),
});
export type TCostLine = z.infer<typeof costLineSchema>;

export const costSchema = z.object({
	currency: z.string().nullable(),
	priceFileStatus: z.enum(PRICE_FILE_STATUSES),
	hoursPerMonth: z.number().positive(),
	lines: z.array(costLineSchema),
	monthlyTotal: z.number().nonnegative().nullable(),
});
export type TCost = z.infer<typeof costSchema>;

export const environmentReportSchema = z.object({
	name: z.enum(ENVIRONMENT_NAMES),
	label: z.string().min(1),
	account: z.string().min(1),
	region: z.string().min(1),
	stacks: z.array(stackSchema),
	resources: z.array(resourceSchema),
	policy: policySchema,
	residency: residencySchema,
	facts: environmentFactsSchema,
	slo: sloSchema,
	cost: costSchema,
	diagram: z.string().min(1),
});
export type TEnvironmentReport = z.infer<typeof environmentReportSchema>;
