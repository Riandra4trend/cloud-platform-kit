import { CHECK_OUTCOME, RULE_LEVEL, type TCheckOutcome, type TRuleLevel } from "@cpk/contracts";
import { A, D, G } from "@mobily/ts-belt";
import { type CfnResource, Stack, Stage, Validations } from "aws-cdk-lib";
import { NagMessageLevel, NagRuleCompliance, type NagRuleResult } from "cdk-nag";
import type { IConstruct } from "constructs";
import { match } from "ts-pattern";

export type TLedgerEntry = {
	stage: string;
	stack: string;
	resourcePath: string;
	resourceType: string;
	ruleId: string;
	pack: string;
	level: TRuleLevel;
	info: string;
	outcome: TCheckOutcome;
	reason: string | null;
};

export type TRuleEvaluation = {
	node: CfnResource;
	ruleId: string;
	pack: string;
	level: NagMessageLevel;
	info: string;
	result: NagRuleResult;
};

export type TCheckLedger = {
	record: (evaluation: TRuleEvaluation) => void;
	entries: () => ReadonlyArray<TLedgerEntry>;
};

const ANNOTATION_PREFIX = /^annotation::/i;
const NO_STAGE = "";

const reasonIn = (scope: IConstruct, ruleId: string): string | undefined => {
	const acknowledged = A.filter(
		scope.node.metadata,
		(entry) => entry.type === Validations.ACKNOWLEDGED_RULES_METADATA_KEY && G.isObject(entry.data),
	);
	const pairs = A.flat(A.map(acknowledged, (entry) => D.toPairs(entry.data as Record<string, string>)));
	return A.find(pairs, ([key]) => key.replace(ANNOTATION_PREFIX, "") === ruleId)?.[1];
};

export const acknowledgmentReason = (node: IConstruct, ruleId: string): string | null =>
	A.head(A.filterMap(A.reverse(node.node.scopes), (scope) => reasonIn(scope, ruleId))) ?? null;

const levelOf = (level: NagMessageLevel): TRuleLevel =>
	level === NagMessageLevel.ERROR ? RULE_LEVEL.ERROR : RULE_LEVEL.WARNING;

const unmetOutcome = (level: TRuleLevel): TCheckOutcome =>
	level === RULE_LEVEL.ERROR ? CHECK_OUTCOME.FAIL : CHECK_OUTCOME.WARNING;

const stageOf = (node: IConstruct): string => Stage.of(node)?.stageName ?? NO_STAGE;

export const createCheckLedger = (): TCheckLedger => {
	const recorded: Array<TLedgerEntry> = [];
	const push = (
		evaluation: TRuleEvaluation,
		ruleId: string,
		outcome: TCheckOutcome,
		reason: string | null,
	): void => {
		recorded.push({
			stage: stageOf(evaluation.node),
			stack: Stack.of(evaluation.node).stackName,
			resourcePath: evaluation.node.node.path,
			resourceType: evaluation.node.cfnResourceType,
			ruleId,
			pack: evaluation.pack,
			level: levelOf(evaluation.level),
			info: evaluation.info,
			outcome,
			reason,
		});
	};
	const unmet = (evaluation: TRuleEvaluation, ruleId: string): void => {
		const reason = acknowledgmentReason(evaluation.node, ruleId);
		const outcome = reason === null ? unmetOutcome(levelOf(evaluation.level)) : CHECK_OUTCOME.ACKNOWLEDGED;
		push(evaluation, ruleId, outcome, reason);
	};
	const record = (evaluation: TRuleEvaluation): void =>
		match(evaluation.result)
			.with(NagRuleCompliance.NOT_APPLICABLE, () => undefined)
			.with(NagRuleCompliance.COMPLIANT, () => push(evaluation, evaluation.ruleId, CHECK_OUTCOME.PASS, null))
			.with(NagRuleCompliance.NON_COMPLIANT, () => unmet(evaluation, evaluation.ruleId))
			.otherwise((findings) =>
				A.isEmpty(findings as ReadonlyArray<string>)
					? push(evaluation, evaluation.ruleId, CHECK_OUTCOME.PASS, null)
					: A.forEach(findings as ReadonlyArray<string>, (finding) =>
							unmet(evaluation, `${evaluation.ruleId}[${finding}]`),
						),
			);
	return { record, entries: () => [...recorded] };
};
