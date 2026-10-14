import { PRODUCT_SLUG, type TDataClassification } from "@cpk/contracts";
import { A, D } from "@mobily/ts-belt";
import { Tags } from "aws-cdk-lib";
import type { IConstruct } from "constructs";
import type { TEnvironmentConfig } from "../config/environment-config";

export const TAG_KEY = {
	PROJECT: "Project",
	ENVIRONMENT: "Environment",
	OWNER: "Owner",
	COST_CENTER: "CostCenter",
	DATA_CLASSIFICATION: "DataClassification",
	MANAGED_BY: "ManagedBy",
} as const;
export type TTagKey = (typeof TAG_KEY)[keyof typeof TAG_KEY];

export const MANDATORY_TAG_KEYS: ReadonlyArray<TTagKey> = [
	TAG_KEY.PROJECT,
	TAG_KEY.ENVIRONMENT,
	TAG_KEY.OWNER,
	TAG_KEY.COST_CENTER,
	TAG_KEY.DATA_CLASSIFICATION,
];

export const MANAGED_BY = "aws-cdk";

export const baseTags = (config: TEnvironmentConfig): Readonly<Record<string, string>> => ({
	[TAG_KEY.PROJECT]: config.tags.project ?? PRODUCT_SLUG,
	[TAG_KEY.ENVIRONMENT]: config.name,
	[TAG_KEY.OWNER]: config.tags.owner,
	[TAG_KEY.COST_CENTER]: config.tags.costCenter,
	[TAG_KEY.MANAGED_BY]: MANAGED_BY,
});

export const stackTags = (
	config: TEnvironmentConfig,
	classification: TDataClassification,
): Readonly<Record<string, string>> => ({
	...baseTags(config),
	[TAG_KEY.DATA_CLASSIFICATION]: classification,
});

export const applyTags = (scope: IConstruct, tags: Readonly<Record<string, string>>): void => {
	A.forEach(D.toPairs(tags as Record<string, string>), ([key, value]) => {
		Tags.of(scope).add(key, value);
	});
};

export const classify = (scope: IConstruct, classification: TDataClassification): void => {
	Tags.of(scope).add(TAG_KEY.DATA_CLASSIFICATION, classification);
};
