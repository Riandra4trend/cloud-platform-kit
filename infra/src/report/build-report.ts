import { createRequire } from "node:module";
import {
	APP_VERSION,
	DATA_CLASSIFICATIONS,
	PRODUCT_NAME,
	platformReportSchema,
	REPORT_FILE,
	type TDataClassification,
	type TEnvironmentReport,
	type TPlatformReport,
} from "@cpk/contracts";
import { A, D } from "@mobily/ts-belt";
import type { CloudAssembly } from "aws-cdk-lib/cx-api";
import type { TPlatformStage } from "../app/platform-stage";
import { ENVIRONMENT_LABEL } from "../messages/report/message";
import type { TLedgerEntry } from "../policy/ledger";
import { allResources, stacksOfStage, synthesizedStacks, type TSynthesizedStack } from "./assembly-reader";
import { costEstimate } from "./cost-usage";
import { environmentFacts } from "./environment-facts";
import { checksByResource, emptyCounts, policySummary, type TValidationReport } from "./policy-summary";
import type { TPriceFile } from "./price-file";
import { residencySummary } from "./residency-summary";
import { factsOf } from "./resource-facts";
import { sloSummary } from "./slo-summary";
import { classificationTag } from "./template-values";

export type TReportInputs = {
	stages: ReadonlyArray<TPlatformStage>;
	assembly: CloudAssembly;
	ledger: ReadonlyArray<TLedgerEntry>;
	validation: TValidationReport;
	prices: TPriceFile;
	generatedAt: string;
};

const requirePackage = createRequire(import.meta.url);
const packageVersion = (name: string): string =>
	(requirePackage(`${name}/package.json`) as { version: string }).version;

const asClassification = (value: string | null): TDataClassification | null =>
	value !== null && A.includes(DATA_CLASSIFICATIONS as ReadonlyArray<string>, value)
		? (value as TDataClassification)
		: null;

export const diagramPath = (name: string): string => `${REPORT_FILE.DIAGRAMS}/${name}.svg`;

const environmentReport = (
	entry: TPlatformStage,
	stacks: ReadonlyArray<TSynthesizedStack>,
	inputs: TReportInputs,
): TEnvironmentReport => {
	const stageId = entry.stage.stageName;
	const stageStacks = stacksOfStage(stacks, stageId);
	const ledger = A.filter(inputs.ledger, (item) => item.stage === stageId);
	const checks = checksByResource(ledger);
	const facts = environmentFacts(stageStacks);
	return {
		name: entry.config.name,
		label: ENVIRONMENT_LABEL[entry.config.name],
		account: entry.config.account,
		region: entry.config.region,
		stacks: [
			...A.map(stageStacks, (stack) => ({
				name: stack.stackName,
				category: stack.category,
				account: stack.account,
				region: stack.region,
				resourceCount: A.length(D.keys(stack.template.Resources)),
				terminationProtection: stack.terminationProtection,
			})),
		],
		resources: [
			...A.map(allResources(stageStacks), (resource) => ({
				stack: resource.stack.stackName,
				logicalId: resource.logicalId,
				path: resource.path,
				type: resource.Type,
				category: resource.stack.category,
				classification: asClassification(classificationTag(resource)),
				facts: factsOf(resource),
				checks: checks[resource.path] ?? emptyCounts(),
			})),
		],
		policy: policySummary(ledger, inputs.validation),
		residency: residencySummary(entry.config, stageStacks),
		facts,
		slo: sloSummary(entry.config, stageStacks),
		cost: costEstimate(facts, stageStacks, inputs.prices),
		diagram: diagramPath(entry.config.name),
	};
};

export const buildPlatformReport = (inputs: TReportInputs): TPlatformReport => {
	const stacks = synthesizedStacks(inputs.assembly);
	return platformReportSchema.parse({
		product: { name: PRODUCT_NAME, version: APP_VERSION },
		generatedAt: inputs.generatedAt,
		toolchain: {
			awsCdkLib: packageVersion("aws-cdk-lib"),
			cdkNag: packageVersion("cdk-nag"),
			node: process.versions.node,
		},
		environments: A.map(inputs.stages, (entry) => environmentReport(entry, stacks, inputs)),
	});
};
