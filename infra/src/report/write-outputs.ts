import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ENVIRONMENT_NAME, REPORT_FILE, type TPlatformReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { CloudAssembly } from "aws-cdk-lib/cx-api";
import type { TPlatformStage } from "../app/platform-stage";
import { diagramModel } from "../diagram/model";
import { renderDiagram } from "../diagram/render";
import { ENVIRONMENT_LABEL } from "../messages/report/message";
import { stacksOfStage, synthesizedStacks } from "./assembly-reader";
import { diagramPath } from "./build-report";
import { environmentFacts } from "./environment-facts";
import type { TValidationReport } from "./policy-summary";

export const VALIDATION_REPORT_FILE = "validation-report.json";

export const readValidationReport = (assembly: CloudAssembly): TValidationReport =>
	JSON.parse(readFileSync(join(assembly.directory, VALIDATION_REPORT_FILE), "utf8")) as TValidationReport;

export type TRenderedDiagram = { environment: string; svg: string };

export const renderDiagrams = (
	stages: ReadonlyArray<TPlatformStage>,
	assembly: CloudAssembly,
): ReadonlyArray<TRenderedDiagram> => {
	const stacks = synthesizedStacks(assembly);
	return A.map(stages, (entry) => {
		const stageStacks = stacksOfStage(stacks, entry.stage.stageName);
		const model = diagramModel(
			entry.config.name,
			ENVIRONMENT_LABEL[entry.config.name],
			entry.config.region,
			environmentFacts(stageStacks),
			stageStacks,
		);
		return { environment: entry.config.name, svg: renderDiagram(model) };
	});
};

const writeFile = (path: string, content: string): void => {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, content, "utf8");
};

export const writeReportFiles = (
	dataDirectory: string,
	report: TPlatformReport,
	diagrams: ReadonlyArray<TRenderedDiagram>,
): ReadonlyArray<string> => {
	const reportPath = join(dataDirectory, REPORT_FILE.NAME);
	writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
	const diagramPaths = A.map(diagrams, (diagram) => {
		const path = join(dataDirectory, diagramPath(diagram.environment));
		writeFile(path, diagram.svg);
		return path;
	});
	return [reportPath, ...diagramPaths];
};

export const productionDiagram = (diagrams: ReadonlyArray<TRenderedDiagram>): TRenderedDiagram | undefined =>
	A.find(diagrams, (diagram) => diagram.environment === ENVIRONMENT_NAME.PROD) ?? undefined;

export const writeDocsDiagram = (path: string, diagrams: ReadonlyArray<TRenderedDiagram>): string | null => {
	const diagram = productionDiagram(diagrams);
	if (diagram === undefined) {
		return null;
	}
	writeFile(path, diagram.svg);
	return path;
};
