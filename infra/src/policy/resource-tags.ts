import { DATA_CLASSIFICATIONS, type TDataClassification } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { type CfnResource, TagManager } from "aws-cdk-lib";
import { TAG_KEY } from "../app/tags";

export const tagsOf = (node: CfnResource): Readonly<Record<string, string>> =>
	TagManager.of(node)?.tagValues() ?? {};

export const isTaggable = (node: CfnResource): boolean => TagManager.of(node) !== undefined;

const isClassification = (value: string | undefined): value is TDataClassification =>
	value !== undefined && A.includes(DATA_CLASSIFICATIONS as ReadonlyArray<string>, value);

export const classificationOf = (node: CfnResource): TDataClassification | null => {
	const value = tagsOf(node)[TAG_KEY.DATA_CLASSIFICATION];
	return isClassification(value) ? value : null;
};
