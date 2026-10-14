import {
	CHECK_OUTCOME,
	type TCheckFinding,
	type TEnvironmentReport,
	type TRuleSummary,
} from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { useMemo, useState } from "react";

export const PACK_FILTER = { ALL: "all", AWS_SOLUTIONS: "AwsSolutions", PLATFORM: "CPK" } as const;
export const OUTCOME_FILTER = { ALL: "all", ACKNOWLEDGED: "acknowledged" } as const;

export type TPolicyFilters = {
	query: string;
	pack: string;
	outcome: string;
	setQuery: (value: string) => void;
	setPack: (value: string) => void;
	setOutcome: (value: string) => void;
	clear: () => void;
	rules: ReadonlyArray<TRuleSummary>;
	findings: ReadonlyArray<TCheckFinding>;
};

const FINDING_SUFFIX = /\[.*\]$/;

const matchesText = (query: string, ...values: ReadonlyArray<string | null>): boolean => {
	const needle = query.trim().toLowerCase();
	return needle === "" || A.some(values, (value) => value?.toLowerCase().includes(needle) === true);
};

export const filterRules = (
	rules: ReadonlyArray<TRuleSummary>,
	query: string,
	pack: string,
	outcome: string,
): ReadonlyArray<TRuleSummary> =>
	A.filter(
		rules,
		(rule) =>
			(pack === PACK_FILTER.ALL || rule.pack === pack) &&
			(outcome === OUTCOME_FILTER.ALL || rule.counts.acknowledged > 0) &&
			matchesText(query, rule.ruleId, rule.info),
	);

export const filterFindings = (
	findings: ReadonlyArray<TCheckFinding>,
	query: string,
	pack: string,
): ReadonlyArray<TCheckFinding> =>
	A.filter(
		findings,
		(finding) =>
			finding.outcome === CHECK_OUTCOME.ACKNOWLEDGED &&
			(pack === PACK_FILTER.ALL || finding.pack === pack) &&
			matchesText(query, finding.ruleId, finding.resourcePath, finding.reason),
	);

export const baseRule = (ruleId: string): string => ruleId.replace(FINDING_SUFFIX, "");

export const usePolicyFilters = (environment: TEnvironmentReport): TPolicyFilters => {
	const [query, setQuery] = useState("");
	const [pack, setPack] = useState<string>(PACK_FILTER.ALL);
	const [outcome, setOutcome] = useState<string>(OUTCOME_FILTER.ALL);
	const rules = useMemo(
		() => filterRules(environment.policy.rules, query, pack, outcome),
		[environment, query, pack, outcome],
	);
	const findings = useMemo(
		() => filterFindings(environment.policy.findings, query, pack),
		[environment, query, pack],
	);
	const clear = (): void => {
		setQuery("");
		setPack(PACK_FILTER.ALL);
		setOutcome(OUTCOME_FILTER.ALL);
	};
	return { query, pack, outcome, setQuery, setPack, setOutcome, clear, rules, findings };
};
