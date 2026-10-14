import { RESOURCE_CATEGORIES, type TResourceCategory } from "@cpk/contracts";
import { A, D, G } from "@mobily/ts-belt";
import type { CloudAssembly } from "aws-cdk-lib/cx-api";
import { STACK_ID } from "../app/naming";

export type TCfnResource = {
	Type: string;
	Properties?: Record<string, unknown>;
	Metadata?: Record<string, unknown>;
	DeletionPolicy?: string;
	UpdateReplacePolicy?: string;
};

export type TTemplate = { Resources: Record<string, TCfnResource> };

export type TSynthesizedStack = {
	stage: string;
	category: TResourceCategory;
	stackName: string;
	account: string;
	region: string;
	terminationProtection: boolean;
	template: TTemplate;
};

export type TTemplateResource = TCfnResource & {
	logicalId: string;
	path: string;
	stack: TSynthesizedStack;
};

const PATH_METADATA = "aws:cdk:path";
const HIERARCHY_SEPARATOR = "/";

const categoryOf = (stackId: string): TResourceCategory | undefined =>
	A.find(RESOURCE_CATEGORIES, (category) => STACK_ID[category] === stackId) ?? undefined;

export const synthesizedStacks = (assembly: CloudAssembly): ReadonlyArray<TSynthesizedStack> =>
	A.filterMap(assembly.stacksRecursively, (artifact) => {
		const [stage = "", stackId = ""] = artifact.hierarchicalId.split(HIERARCHY_SEPARATOR);
		const category = categoryOf(stackId);
		return category === undefined
			? undefined
			: {
					stage,
					category,
					stackName: artifact.stackName,
					account: artifact.environment.account,
					region: artifact.environment.region,
					terminationProtection: artifact.terminationProtection === true,
					template: artifact.template as TTemplate,
				};
	});

export const stacksOfStage = (
	stacks: ReadonlyArray<TSynthesizedStack>,
	stage: string,
): ReadonlyArray<TSynthesizedStack> => A.filter(stacks, (stack) => stack.stage === stage);

export const resourcesOf = (stack: TSynthesizedStack): ReadonlyArray<TTemplateResource> =>
	A.map(D.toPairs(stack.template.Resources), ([logicalId, resource]) => ({
		...resource,
		logicalId,
		path: G.isString(resource.Metadata?.[PATH_METADATA])
			? (resource.Metadata[PATH_METADATA] as string)
			: logicalId,
		stack,
	}));

export const allResources = (stacks: ReadonlyArray<TSynthesizedStack>): ReadonlyArray<TTemplateResource> =>
	A.flat(A.map(stacks, resourcesOf));

export const ofType = (
	resources: ReadonlyArray<TTemplateResource>,
	type: string,
): ReadonlyArray<TTemplateResource> => A.filter(resources, (resource) => resource.Type === type);

export const stackOf = (
	stacks: ReadonlyArray<TSynthesizedStack>,
	category: TResourceCategory,
): TSynthesizedStack | undefined => A.find(stacks, (stack) => stack.category === category) ?? undefined;
