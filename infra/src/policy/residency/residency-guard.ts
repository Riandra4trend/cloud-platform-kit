import { A } from "@mobily/ts-belt";
import { CfnResource, type IAspect, Validations } from "aws-cdk-lib";
import type { IConstruct } from "constructs";
import { copyViolations } from "./copy-destinations";
import { edgeOriginViolations } from "./edge-origins";
import { regionViolations } from "./region-check";
import type { TResidencyPolicy, TResidencyViolation } from "./types";

export const residencyViolations = (
	node: CfnResource,
	policy: TResidencyPolicy,
): ReadonlyArray<TResidencyViolation> => [
	...regionViolations(node, policy),
	...edgeOriginViolations(node),
	...copyViolations(node, policy),
];

export const residencyGuard = (policy: TResidencyPolicy): IAspect => ({
	visit: (node: IConstruct): void => {
		if (!CfnResource.isCfnResource(node)) {
			return;
		}
		A.forEach(residencyViolations(node, policy), (violation) => {
			Validations.of(node).addError(violation.rule, violation.message);
		});
	},
});
