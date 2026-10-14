import { APP_VERSION } from "@cpk/contracts";
import { createLogger, LOG_LEVEL, type TLogger } from "@cpk/contracts/logging";
import type { Hono } from "hono";
import { createApp } from "./app";
import { type TServiceConfig, telemetryEnabled } from "./config";
import { createMemoryConsentStore } from "./consents/memory-store";
import { DEPENDENCY } from "./domain/constants";
import type { TLifecycle } from "./health/health-routes";
import { tcpProbe } from "./health/readiness";
import type { TAppEnv } from "./http/app-env";
import { createTelemetry, noExporters, otlpExporters, type TTelemetry } from "./telemetry/telemetry";

export type TRuntime = {
	app: Hono<TAppEnv>;
	logger: TLogger;
	telemetry: TTelemetry;
	lifecycle: TLifecycle & { drain: () => void };
};

const LOCAL_ENV = "local";

export const createLifecycle = (now: () => number): TRuntime["lifecycle"] => {
	let draining = false;
	return {
		startedAt: now(),
		isDraining: (): boolean => draining,
		drain: (): void => {
			draining = true;
		},
	};
};

export const createRuntime = (config: TServiceConfig, now: () => number = Date.now): TRuntime => {
	const logger = createLogger({
		service: config.OTEL_SERVICE_NAME,
		version: APP_VERSION,
		env: config.APP_ENV,
		level: config.LOG_LEVEL ?? (config.APP_ENV === LOCAL_ENV ? LOG_LEVEL.DEBUG : LOG_LEVEL.INFO),
	});
	const exporters =
		telemetryEnabled(config) && config.OTEL_EXPORTER_OTLP_ENDPOINT !== undefined
			? otlpExporters(config.OTEL_EXPORTER_OTLP_ENDPOINT)
			: noExporters();
	const telemetry = createTelemetry({
		serviceName: config.OTEL_SERVICE_NAME,
		version: APP_VERSION,
		environment: config.APP_ENV,
		...exporters,
	});
	const lifecycle = createLifecycle(now);
	const app = createApp({
		config,
		logger,
		telemetry,
		store: createMemoryConsentStore(),
		probes: [tcpProbe(DEPENDENCY.DATABASE, config.DB_HOST, config.DB_PORT, config.READINESS_TIMEOUT_MS)],
		lifecycle,
		now,
	});
	return { app, logger, telemetry, lifecycle };
};
