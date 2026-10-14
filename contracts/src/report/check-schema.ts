import { z } from "zod";
import { CHECK_OUTCOMES, RULE_LEVEL } from "../domain";

const countSchema = z.number().int().nonnegative();

export const ruleLevelSchema = z.enum([RULE_LEVEL.ERROR, RULE_LEVEL.WARNING]);
export const checkOutcomeSchema = z.enum(CHECK_OUTCOMES);

export const outcomeCountsSchema = z.object({
	pass: countSchema,
	acknowledged: countSchema,
	warning: countSchema,
	fail: countSchema,
});
export type TOutcomeCounts = z.infer<typeof outcomeCountsSchema>;

export const ruleSummarySchema = z.object({
	ruleId: z.string().min(1),
	pack: z.string().min(1),
	level: ruleLevelSchema,
	info: z.string(),
	counts: outcomeCountsSchema,
});
export type TRuleSummary = z.infer<typeof ruleSummarySchema>;

export const checkFindingSchema = z.object({
	ruleId: z.string().min(1),
	pack: z.string().min(1),
	level: ruleLevelSchema,
	outcome: checkOutcomeSchema,
	resourcePath: z.string().min(1),
	resourceType: z.string().min(1),
	stack: z.string().min(1),
	info: z.string(),
	reason: z.string().nullable(),
});
export type TCheckFinding = z.infer<typeof checkFindingSchema>;

export const residencyStackSchema = z.object({
	stack: z.string().min(1),
	region: z.string().min(1),
	approved: z.boolean(),
});
export type TResidencyStack = z.infer<typeof residencyStackSchema>;

export const approvedRegionSchema = z.object({
	region: z.string().min(1),
	basis: z.string().min(1),
	reference: z.string().nullable(),
});
export type TApprovedRegion = z.infer<typeof approvedRegionSchema>;

export const residencySchema = z.object({
	approvedRegions: z.array(approvedRegionSchema).min(1),
	stacks: z.array(residencyStackSchema),
	edgeOrigins: z.array(
		z.object({ distribution: z.string(), origin: z.string(), classification: z.string() }),
	),
});
export type TResidency = z.infer<typeof residencySchema>;

export const policySchema = z.object({
	totals: outcomeCountsSchema,
	rules: z.array(ruleSummarySchema),
	findings: z.array(checkFindingSchema),
	schemaValidation: z.object({ plugin: z.string(), conclusion: z.string(), warnings: countSchema }),
});
export type TPolicy = z.infer<typeof policySchema>;
