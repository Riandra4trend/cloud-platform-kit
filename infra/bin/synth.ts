import { rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { APP_VERSION, REPORT_FILE } from "@cpk/contracts";
import { createLogger, LOG_LEVEL, logLevelFrom } from "@cpk/contracts/logging";
import { A } from "@mobily/ts-belt";
import { buildPlatformApp } from "../src/app/build-app";
import { loadEnvironments } from "../src/config/load";
import { REPORT_MESSAGE } from "../src/messages/report/message";
import { EInfraError, INFRA_ERROR_CODE } from "../src/platform/errors";
import { LOG_EVENT } from "../src/platform/log-events";
import { staleAcknowledgments } from "../src/policy/acknowledgment-audit";
import { buildPlatformReport } from "../src/report/build-report";
import { loadPriceFile } from "../src/report/price-file";
import {
	readValidationReport,
	renderDiagrams,
	writeDocsDiagram,
	writeReportFiles,
} from "../src/report/write-outputs";

const ROOT = resolve(import.meta.dirname, "..", "..");
const PATHS = {
	OUTDIR: join(ROOT, "infra", "cdk.out"),
	PRICES: join(ROOT, "infra", "pricing", "prices.json"),
	SCORECARD_DATA: join(ROOT, "scorecard", "public", REPORT_FILE.DIRECTORY),
	DOCS_DIAGRAM: join(ROOT, "docs", "architecture.svg"),
} as const;
const SERVICE = "platform-synth";
const ENV_NAME = "build";

const logger = createLogger({
	service: SERVICE,
	version: APP_VERSION,
	env: ENV_NAME,
	level: logLevelFrom(process.env.LOG_LEVEL, LOG_LEVEL.INFO),
});

const main = (): void => {
	const started = Date.now();
	rmSync(PATHS.OUTDIR, { recursive: true, force: true });
	const configs = loadEnvironments(process.env);
	const platform = buildPlatformApp(configs, { outdir: PATHS.OUTDIR });
	const assembly = platform.app.synth();
	const ledger = platform.ledger.entries();
	const stale = staleAcknowledgments(platform.app, ledger);
	if (!A.isEmpty(stale)) {
		throw new EInfraError(
			INFRA_ERROR_CODE.SYNTHESIS_FAILED,
			REPORT_MESSAGE.STALE_ACKNOWLEDGMENTS,
			A.map(stale, (entry) => ({ path: entry.scopePath, message: entry.ruleId })),
		);
	}
	logger.info(LOG_EVENT.SYNTH_FINISHED, {
		environments: configs.length,
		stacks: assembly.stacksRecursively.length,
		checks: ledger.length,
		duration_ms: Date.now() - started,
	});
	const report = buildPlatformReport({
		stages: platform.stages,
		assembly,
		ledger,
		validation: readValidationReport(assembly),
		prices: loadPriceFile(PATHS.PRICES),
		generatedAt: new Date().toISOString(),
	});
	const diagrams = renderDiagrams(platform.stages, assembly);
	rmSync(PATHS.SCORECARD_DATA, { recursive: true, force: true });
	const written = writeReportFiles(PATHS.SCORECARD_DATA, report, diagrams);
	logger.info(LOG_EVENT.REPORT_WRITTEN, { files: written.length, directory: PATHS.SCORECARD_DATA });
	const docsDiagram = writeDocsDiagram(PATHS.DOCS_DIAGRAM, diagrams);
	logger.info(LOG_EVENT.DIAGRAM_WRITTEN, { path: docsDiagram });
};

try {
	main();
} catch (error) {
	logger.error(LOG_EVENT.SYNTH_FAILED, {
		err: error,
		issues: error instanceof EInfraError ? error.issues : [],
	});
	process.exitCode = 1;
}
