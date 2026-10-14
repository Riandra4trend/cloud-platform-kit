import { resolve } from "node:path";
import { APP_VERSION } from "@cpk/contracts";
import { createLogger, LOG_LEVEL } from "@cpk/contracts/logging";
import { A } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import { loadWorkflows } from "./load-workflows";
import { checkWorkflows } from "./rules";
import { LOG_EVENT } from "./workflow-model";

const DEFAULT_DIRECTORY = ".github/workflows";
const SERVICE = "workflow-policy";
const ENV_NAME = "build";
const FAILED = 1;

const logger = createLogger({ service: SERVICE, version: APP_VERSION, env: ENV_NAME, level: LOG_LEVEL.INFO });

const directory = resolve(process.argv[2] ?? DEFAULT_DIRECTORY);
const files = loadWorkflows(directory);
const findings = checkWorkflows(files);

match(A.isEmpty(findings))
	.with(true, () => {
		logger.info(LOG_EVENT.CHECK_PASSED, { workflows: A.length(files) });
	})
	.with(false, () => {
		A.forEach(findings, (entry) => {
			logger.error(LOG_EVENT.CHECK_FAILED, entry);
		});
		process.exitCode = FAILED;
	})
	.exhaustive();
