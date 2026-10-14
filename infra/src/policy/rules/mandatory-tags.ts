import { DATA_CLASSIFICATIONS, ENVIRONMENT_NAMES } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { CfnResource } from "aws-cdk-lib";
import { NagRuleCompliance, type NagRuleResult } from "cdk-nag";
import { MANDATORY_TAG_KEYS, TAG_KEY, type TTagKey } from "../../app/tags";
import { isTaggable, tagsOf } from "../resource-tags";

export const TAG_FINDING = {
	MISSING: "Missing",
	INVALID: "Invalid",
} as const;

const ALLOWED_VALUES: Readonly<Partial<Record<TTagKey, ReadonlyArray<string>>>> = {
	[TAG_KEY.ENVIRONMENT]: ENVIRONMENT_NAMES,
	[TAG_KEY.DATA_CLASSIFICATION]: DATA_CLASSIFICATIONS,
};

const findingFor = (key: TTagKey, value: string | undefined): string | null => {
	if (value === undefined || value.trim() === "") {
		return `${TAG_FINDING.MISSING}::${key}`;
	}
	const allowed = ALLOWED_VALUES[key];
	return allowed !== undefined && !A.includes(allowed, value) ? `${TAG_FINDING.INVALID}::${key}` : null;
};

export const mandatoryTags = (node: CfnResource): NagRuleResult => {
	if (!isTaggable(node)) {
		return NagRuleCompliance.NOT_APPLICABLE;
	}
	const tags = tagsOf(node);
	return [...A.filterMap(MANDATORY_TAG_KEYS, (key) => findingFor(key, tags[key]) ?? undefined)];
};
