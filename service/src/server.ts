import { APP_VERSION } from "@cpk/contracts";
import { createLogger, LOG_LEVEL } from "@cpk/contracts/logging";
import { serve } from "@hono/node-server";
import { A } from "@mobily/ts-belt";
import { context } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { createRuntime } from "./bootstrap";
import { parseConfig } from "./config";
import { SERVICE_NAME } from "./domain/constants";
import { LOG_EVENT } from "./platform/log-events";
import { EXIT_CODE, gracefulShutdown } from "./shutdown";

const SIGNALS = ["SIGTERM", "SIGINT"] as const;
const STARTUP_ENV = "startup";

const startupLogger = createLogger({
	service: SERVICE_NAME,
	version: APP_VERSION,
	env: STARTUP_ENV,
	level: LOG_LEVEL.INFO,
});

const start = (): void => {
	const config = parseConfig(process.env);
	context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
	const runtime = createRuntime(config);
	const server = serve({ fetch: runtime.app.fetch, port: config.PORT, hostname: config.HOST }, (info) => {
		runtime.logger.info(LOG_EVENT.SERVER_STARTED, { port: info.port, environment: config.APP_ENV });
	});
	const stop = gracefulShutdown({
		server,
		logger: runtime.logger,
		drain: runtime.lifecycle.drain,
		flushTelemetry: runtime.telemetry.shutdown,
		graceMs: config.SHUTDOWN_GRACE_MS,
		exit: (code: number): void => process.exit(code),
		schedule: setTimeout,
	});
	A.forEach(SIGNALS, (signal) => {
		process.once(signal, stop);
	});
};

try {
	start();
} catch (error) {
	startupLogger.error(LOG_EVENT.CONFIG_INVALID, { err: error });
	process.exitCode = EXIT_CODE.FAILED;
}
