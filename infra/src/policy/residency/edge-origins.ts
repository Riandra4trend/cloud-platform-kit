import { DATA_CLASSIFICATION } from "@cpk/contracts";
import { A, G } from "@mobily/ts-belt";
import { CfnResource, Stack } from "aws-cdk-lib";
import { CfnDistribution } from "aws-cdk-lib/aws-cloudfront";
import { CfnBucket } from "aws-cdk-lib/aws-s3";
import { RESIDENCY_MESSAGE } from "../../messages/policy/rules";
import { classificationOf } from "../resource-tags";
import { RESIDENCY_RULE, type TResidencyViolation } from "./types";

const GET_ATT = "Fn::GetAtt";

type TOrigin = { domainName?: unknown; id?: string };

export type TEdgeOrigin = {
	distribution: string;
	origin: string;
	classification: string;
};

const referencedLogicalId = (domainName: unknown): string | null => {
	const getAtt = G.isObject(domainName) ? (domainName as Record<string, unknown>)[GET_ATT] : undefined;
	return G.isArray(getAtt) && G.isString(getAtt[0]) ? getAtt[0] : null;
};

const resourceByLogicalId = (stack: Stack, logicalId: string): CfnResource | undefined =>
	A.find(
		stack.node.findAll(),
		(construct): construct is CfnResource =>
			CfnResource.isCfnResource(construct) && stack.resolve(construct.logicalId) === logicalId,
	) as CfnResource | undefined;

const originClassification = (stack: Stack, origin: TOrigin): string => {
	const logicalId = referencedLogicalId(origin.domainName);
	const target = logicalId === null ? undefined : resourceByLogicalId(stack, logicalId);
	return target instanceof CfnBucket ? (classificationOf(target) ?? "") : "";
};

export const edgeOrigins = (node: CfnResource): ReadonlyArray<TEdgeOrigin> => {
	if (!(node instanceof CfnDistribution)) {
		return [];
	}
	const stack = Stack.of(node);
	const config = stack.resolve(node.distributionConfig) as { origins?: ReadonlyArray<TOrigin> };
	return A.map(config.origins ?? [], (origin) => ({
		distribution: node.node.path,
		origin: origin.id ?? "",
		classification: originClassification(stack, origin),
	}));
};

export const edgeOriginViolations = (node: CfnResource): ReadonlyArray<TResidencyViolation> =>
	A.filterMap(edgeOrigins(node), (origin) =>
		origin.classification === DATA_CLASSIFICATION.PUBLIC
			? undefined
			: {
					rule: RESIDENCY_RULE.EDGE_ORIGIN_NOT_PUBLIC,
					message: `${RESIDENCY_MESSAGE.EDGE_ORIGIN_NOT_PUBLIC} (${origin.origin})`,
				},
	);
