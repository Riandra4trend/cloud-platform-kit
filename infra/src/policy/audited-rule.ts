import type { CfnResource } from "aws-cdk-lib";
import type { IApplyRule, NagRuleResult } from "cdk-nag";
import type { TCheckLedger } from "./ledger";

export const ruleSuffix = (params: IApplyRule): string => params.ruleSuffixOverride ?? params.rule.name;

export const auditedRule = (params: IApplyRule, packName: string, ledger: TCheckLedger): IApplyRule => {
	const suffix = ruleSuffix(params);
	const ruleId = `${packName}-${suffix}`;
	return {
		ruleSuffixOverride: suffix,
		info: params.info,
		explanation: params.explanation,
		level: params.level,
		node: params.node,
		rule: (node: CfnResource): NagRuleResult => {
			const result = params.rule(node);
			ledger.record({ node, ruleId, pack: packName, level: params.level, info: params.info, result });
			return result;
		},
	};
};
