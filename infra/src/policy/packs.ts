import { CHECK_PACK } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { CfnResource } from "aws-cdk-lib";
import { AwsSolutionsChecks, type IApplyRule, NagMessageLevel, NagPack, type NagRuleResult } from "cdk-nag";
import type { IConstruct } from "constructs";
import { PLATFORM_RULE_TEXT } from "../messages/policy/rules";
import { auditedRule } from "./audited-rule";
import type { TCheckLedger } from "./ledger";
import {
	deletionProtectionInProduction,
	retainedInProduction,
	type TProductionResolver,
} from "./rules/deletion-protection";
import { customerManagedKeyForSensitiveData, encryptionAtRest } from "./rules/encryption";
import { mandatoryTags } from "./rules/mandatory-tags";
import { noPublicBuckets } from "./rules/public-buckets";

export const PLATFORM_PACK_NAME = "CloudPlatformKit";

type TPlatformRule = {
	suffix: keyof typeof PLATFORM_RULE_TEXT;
	level: NagMessageLevel;
	check: (node: CfnResource) => NagRuleResult;
};

export const platformRules = (isProduction: TProductionResolver): ReadonlyArray<TPlatformRule> => [
	{ suffix: "ENC1", level: NagMessageLevel.ERROR, check: encryptionAtRest },
	{ suffix: "ENC2", level: NagMessageLevel.ERROR, check: customerManagedKeyForSensitiveData },
	{ suffix: "TAG1", level: NagMessageLevel.ERROR, check: mandatoryTags },
	{ suffix: "S3P1", level: NagMessageLevel.ERROR, check: noPublicBuckets },
	{ suffix: "DEL1", level: NagMessageLevel.ERROR, check: retainedInProduction(isProduction) },
	{ suffix: "DEL2", level: NagMessageLevel.ERROR, check: deletionProtectionInProduction(isProduction) },
];

export class AuditedAwsSolutionsChecks extends AwsSolutionsChecks {
	private readonly ledger: TCheckLedger;

	constructor(scope: IConstruct, ledger: TCheckLedger) {
		super(scope, { verbose: true, writeSuppressionsToCloudFormation: true });
		this.ledger = ledger;
	}

	protected override applyRule(params: IApplyRule): void {
		super.applyRule(auditedRule(params, this.readPackName, this.ledger));
	}
}

export class PlatformChecks extends NagPack {
	public readonly name = PLATFORM_PACK_NAME;
	private readonly ledger: TCheckLedger;
	private readonly rules: ReadonlyArray<TPlatformRule>;

	constructor(scope: IConstruct, ledger: TCheckLedger, isProduction: TProductionResolver) {
		super(scope, { verbose: true });
		this.packName = CHECK_PACK.PLATFORM;
		this.ledger = ledger;
		this.rules = platformRules(isProduction);
	}

	protected override applyRule(params: IApplyRule): void {
		super.applyRule(auditedRule(params, this.readPackName, this.ledger));
	}

	protected checkResource(node: CfnResource): void {
		A.forEach(this.rules, (rule) =>
			this.applyRule({
				ruleSuffixOverride: rule.suffix,
				info: PLATFORM_RULE_TEXT[rule.suffix].info,
				explanation: PLATFORM_RULE_TEXT[rule.suffix].explanation,
				level: rule.level,
				node,
				rule: rule.check,
			}),
		);
	}
}
