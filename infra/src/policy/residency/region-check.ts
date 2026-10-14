import { type CfnResource, Stack, Token } from "aws-cdk-lib";
import { CfnWebACL } from "aws-cdk-lib/aws-wafv2";
import { match } from "ts-pattern";
import { RESIDENCY_MESSAGE } from "../../messages/policy/rules";
import { RESIDENCY_RULE, type TResidencyPolicy, type TResidencyViolation } from "./types";

const CLOUDFRONT_SCOPE = "CLOUDFRONT";

type TRegionFreeCheck = (node: CfnResource) => boolean;

export const REGION_FREE_TYPES: ReadonlyMap<string, TRegionFreeCheck> = new Map<string, TRegionFreeCheck>([
	["AWS::CertificateManager::Certificate", (): boolean => true],
	[
		CfnWebACL.CFN_RESOURCE_TYPE_NAME,
		(node: CfnResource): boolean => node instanceof CfnWebACL && node.scope === CLOUDFRONT_SCOPE,
	],
]);

const isRegionFree = (node: CfnResource): boolean =>
	REGION_FREE_TYPES.get(node.cfnResourceType)?.(node) === true;

export const regionViolations = (
	node: CfnResource,
	policy: TResidencyPolicy,
): ReadonlyArray<TResidencyViolation> => {
	const region = Stack.of(node).region;
	return match(region)
		.when(
			(value) => Token.isUnresolved(value),
			() => [{ rule: RESIDENCY_RULE.REGION_UNRESOLVED, message: RESIDENCY_MESSAGE.REGION_UNRESOLVED }],
		)
		.when(
			(value) => policy.approvedRegions.has(value) || isRegionFree(node),
			() => [],
		)
		.otherwise((value) => [
			{
				rule: RESIDENCY_RULE.REGION_NOT_APPROVED,
				message: `${RESIDENCY_MESSAGE.REGION_NOT_APPROVED} (${value})`,
			},
		]);
};
