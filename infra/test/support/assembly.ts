import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	ENVIRONMENT_NAMES,
	REPORT_FILE,
	RESOURCE_CATEGORIES,
	RESOURCE_CATEGORY,
	type TEnvironmentName,
	type TPlatformReport,
	type TResourceCategory,
} from "@cpk/contracts";
import { A, D } from "@mobily/ts-belt";
import { Template } from "aws-cdk-lib/assertions";
import { CloudAssembly, type CloudFormationStackArtifact } from "aws-cdk-lib/cx-api";
import { inject } from "vitest";
import { STACK_ID, STAGE_ID } from "../../src/app/naming";
import type { TDeclaredAcknowledgment } from "../../src/policy/acknowledgment-audit";
import type { TLedgerEntry } from "../../src/policy/ledger";
import { FIXTURE_FILE } from "./fixture-files";

type TCfnTemplate = { Resources: Record<string, { Type: string; Properties?: Record<string, unknown> }> };

const directory = (): string => inject("fixtureDirectory");

const readJson = <TValue>(...segments: ReadonlyArray<string>): TValue =>
	JSON.parse(readFileSync(join(directory(), ...segments), "utf8")) as TValue;

export const assembly = (): CloudAssembly => new CloudAssembly(join(directory(), FIXTURE_FILE.ASSEMBLY));

export const stackArtifact = (
	environment: TEnvironmentName,
	category: TResourceCategory,
): CloudFormationStackArtifact => {
	const id = `${STAGE_ID[environment]}/${STACK_ID[category]}`;
	const found = A.find(assembly().stacksRecursively, (artifact) => artifact.hierarchicalId === id);
	if (found === undefined || found === null) {
		throw new Error(id);
	}
	return found;
};

export const rawTemplate = (environment: TEnvironmentName, category: TResourceCategory): TCfnTemplate =>
	stackArtifact(environment, category).template as TCfnTemplate;

export const template = (environment: TEnvironmentName, category: TResourceCategory): Template =>
	Template.fromJSON(rawTemplate(environment, category));

export const resourcesOfType = (
	environment: TEnvironmentName,
	category: TResourceCategory,
	type: string,
): ReadonlyArray<Record<string, unknown>> =>
	A.filterMap(D.values(rawTemplate(environment, category).Resources), (resource) =>
		resource.Type === type ? (resource.Properties ?? {}) : undefined,
	);

export const allTemplates = (environment: TEnvironmentName): ReadonlyArray<TCfnTemplate> =>
	A.map(
		assembly().getNestedAssembly(`assembly-${STAGE_ID[environment]}`).stacks,
		(stack) => stack.template as TCfnTemplate,
	);

export const everyEnvironment = ENVIRONMENT_NAMES;

export const everyCategory: ReadonlyArray<TResourceCategory> = A.reject(
	RESOURCE_CATEGORIES,
	(category) => category === RESOURCE_CATEGORY.RECOVERY,
);

export const ledger = (): ReadonlyArray<TLedgerEntry> =>
	readJson<ReadonlyArray<TLedgerEntry>>(FIXTURE_FILE.LEDGER);

export const acknowledgments = (): {
	declared: ReadonlyArray<TDeclaredAcknowledgment>;
	stale: ReadonlyArray<TDeclaredAcknowledgment>;
} => readJson(FIXTURE_FILE.ACKNOWLEDGMENTS);

export const report = (): TPlatformReport => readJson<TPlatformReport>(FIXTURE_FILE.DATA, REPORT_FILE.NAME);

export const diagram = (environment: TEnvironmentName): string =>
	readFileSync(join(directory(), FIXTURE_FILE.DATA, REPORT_FILE.DIAGRAMS, `${environment}.svg`), "utf8");

export const validationReport = (): {
	pluginReports: ReadonlyArray<{ pluginName: string; violations: ReadonlyArray<unknown> }>;
} => readJson(FIXTURE_FILE.ASSEMBLY, "validation-report.json");
