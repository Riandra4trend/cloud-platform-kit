import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { A } from "@mobily/ts-belt";
import type { TestProject } from "vitest/node";
import { buildPlatformApp } from "../../src/app/build-app";
import { loadEnvironments } from "../../src/config/load";
import { declaredAcknowledgments, staleAcknowledgments } from "../../src/policy/acknowledgment-audit";
import { buildPlatformReport } from "../../src/report/build-report";
import { EMPTY_PRICE_FILE } from "../../src/report/price-file";
import { readValidationReport, renderDiagrams, writeReportFiles } from "../../src/report/write-outputs";
import { CREDENTIAL_VARIABLES, FIXTURE_FILE } from "./fixture-files";

const scrubCredentials = (directory: string): void => {
	A.forEach(CREDENTIAL_VARIABLES, (name) => {
		delete process.env[name];
	});
	process.env.AWS_EC2_METADATA_DISABLED = "true";
	process.env.AWS_CONFIG_FILE = join(directory, FIXTURE_FILE.MISSING_AWS_CONFIG);
	process.env.AWS_SHARED_CREDENTIALS_FILE = join(directory, FIXTURE_FILE.MISSING_AWS_CONFIG);
};

const setup = (project: TestProject): (() => void) => {
	const directory = mkdtempSync(join(tmpdir(), "cpk-assembly-"));
	scrubCredentials(directory);
	const outdir = join(directory, FIXTURE_FILE.ASSEMBLY);
	const platform = buildPlatformApp(loadEnvironments({}), { outdir });
	const assembly = platform.app.synth();
	const ledger = platform.ledger.entries();
	writeFileSync(join(directory, FIXTURE_FILE.LEDGER), JSON.stringify(ledger));
	writeFileSync(
		join(directory, FIXTURE_FILE.ACKNOWLEDGMENTS),
		JSON.stringify({
			declared: declaredAcknowledgments(platform.app),
			stale: staleAcknowledgments(platform.app, ledger),
		}),
	);
	const report = buildPlatformReport({
		stages: platform.stages,
		assembly,
		ledger,
		validation: readValidationReport(assembly),
		prices: EMPTY_PRICE_FILE,
		generatedAt: new Date(0).toISOString(),
	});
	writeReportFiles(join(directory, FIXTURE_FILE.DATA), report, renderDiagrams(platform.stages, assembly));
	project.provide("fixtureDirectory", directory);
	return (): void => {
		rmSync(directory, { recursive: true, force: true });
	};
};

export default setup;

declare module "vitest" {
	export interface ProvidedContext {
		fixtureDirectory: string;
	}
}
