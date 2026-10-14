import {
	CHECK_OUTCOME,
	type TCheckFinding,
	type TOutcomeCounts,
	type TPolicy,
	type TRuleSummary,
} from "@cpk/contracts";
import { A, D, G } from "@mobily/ts-belt";
import type { TLedgerEntry } from "../policy/ledger";

export type TValidationReport = {
	pluginReports?: ReadonlyArray<{
		pluginName?: string;
		conclusion?: string;
		violations?: ReadonlyArray<unknown>;
		suppressedViolations?: ReadonlyArray<unknown>;
	}>;
};

export const SCHEMA_PLUGIN = "CloudFormation Validate";
const SUCCESS = "success";
const FINDING_SUFFIX = /\[.*\]$/;

export const emptyCounts = (): TOutcomeCounts => ({ pass: 0, acknowledged: 0, warning: 0, fail: 0 });

export const countOutcomes = (entries: ReadonlyArray<TLedgerEntry>): TOutcomeCounts =>
	A.reduce(entries, emptyCounts(), (counts, entry) => ({
		...counts,
		[entry.outcome]: counts[entry.outcome] + 1,
	}));

export const baseRuleId = (ruleId: string): string => ruleId.replace(FINDING_SUFFIX, "");

const ruleSummaries = (entries: ReadonlyArray<TLedgerEntry>): ReadonlyArray<TRuleSummary> => {
	const rules = A.uniq(A.map(entries, (entry) => baseRuleId(entry.ruleId)));
	return A.sortBy(
		A.filterMap(rules, (ruleId) => {
			const matching = A.filter(entries, (entry) => baseRuleId(entry.ruleId) === ruleId);
			const sample = A.head(matching);
			return sample === undefined || sample === null
				? undefined
				: {
						ruleId,
						pack: sample.pack,
						level: sample.level,
						info: sample.info,
						counts: countOutcomes(matching),
					};
		}),
		(rule) => rule.ruleId,
	);
};

const findingOf = (entry: TLedgerEntry): TCheckFinding => ({
	ruleId: entry.ruleId,
	pack: entry.pack,
	level: entry.level,
	outcome: entry.outcome,
	resourcePath: entry.resourcePath,
	resourceType: entry.resourceType,
	stack: entry.stack,
	info: entry.info,
	reason: entry.reason,
});

const schemaValidation = (report: TValidationReport): TPolicy["schemaValidation"] => {
	const plugin = A.find(report.pluginReports ?? [], (entry) => entry.pluginName === SCHEMA_PLUGIN);
	return {
		plugin: SCHEMA_PLUGIN,
		conclusion: G.isString(plugin?.conclusion) ? plugin.conclusion : SUCCESS,
		warnings: plugin?.violations?.length ?? 0,
	};
};

export const policySummary = (
	entries: ReadonlyArray<TLedgerEntry>,
	validation: TValidationReport,
): TPolicy => ({
	totals: countOutcomes(entries),
	rules: [...ruleSummaries(entries)],
	findings: [
		...A.map(
			A.filter(entries, (entry) => entry.outcome !== CHECK_OUTCOME.PASS),
			findingOf,
		),
	],
	schemaValidation: schemaValidation(validation),
});

export const checksByResource = (
	entries: ReadonlyArray<TLedgerEntry>,
): Readonly<Record<string, TOutcomeCounts>> => {
	const paths = A.uniq(A.map(entries, (entry) => entry.resourcePath));
	return D.fromPairs(
		A.map(
			paths,
			(path) => [path, countOutcomes(A.filter(entries, (entry) => entry.resourcePath === path))] as const,
		),
	);
};
