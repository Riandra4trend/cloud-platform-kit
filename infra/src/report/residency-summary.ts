import type { TResidency } from "@cpk/contracts";
import { A, G } from "@mobily/ts-belt";
import type { TEnvironmentConfig } from "../config/environment-config";
import { allResources, ofType, type TSynthesizedStack } from "./assembly-reader";
import { CFN_TYPE } from "./cfn-types";
import { classificationTag, propertyOf, referencedLogicalId } from "./template-values";

const UNKNOWN = "unclassified";

type TOrigin = { Id?: unknown; DomainName?: unknown };

export const residencySummary = (
	config: TEnvironmentConfig,
	stacks: ReadonlyArray<TSynthesizedStack>,
): TResidency => {
	const approved = new Set(A.map(config.approvedRegions, (approval) => approval.region));
	const resources = allResources(stacks);
	const distributions = ofType(resources, CFN_TYPE.DISTRIBUTION);
	return {
		approvedRegions: [
			...A.map(config.approvedRegions, (approval) => ({
				region: approval.region,
				basis: approval.basis,
				reference: approval.reference,
			})),
		],
		stacks: [
			...A.map(stacks, (stack) => ({
				stack: stack.stackName,
				region: stack.region,
				approved: approved.has(stack.region),
			})),
		],
		edgeOrigins: [
			...A.flat(
				A.map(distributions, (distribution) => {
					const config = propertyOf(distribution, "DistributionConfig") as
						| { Origins?: ReadonlyArray<TOrigin> }
						| undefined;
					return A.map(config?.Origins ?? [], (origin) => {
						const logicalId = referencedLogicalId(origin.DomainName);
						const target = A.find(
							resources,
							(resource) => resource.logicalId === logicalId && resource.stack === distribution.stack,
						);
						return {
							distribution: distribution.path,
							origin: G.isString(origin.Id) ? origin.Id : UNKNOWN,
							classification: G.isNullable(target) ? UNKNOWN : (classificationTag(target) ?? UNKNOWN),
						};
					});
				}),
			),
		],
	};
};
