import { APP_VERSION } from "@cpk/contracts";
import { createLogger, LOG_LEVEL } from "@cpk/contracts/logging";
import {
	AggregationTemporality,
	InMemoryMetricExporter,
	PeriodicExportingMetricReader,
	type ResourceMetrics,
} from "@opentelemetry/sdk-metrics";
import { InMemorySpanExporter, SimpleSpanProcessor } from "@opentelemetry/sdk-trace-base";
import type { Hono } from "hono";
import { createApp } from "../../src/app";
import { createLifecycle } from "../../src/bootstrap";
import { parseConfig } from "../../src/config";
import type { TConsentStore } from "../../src/consents/consent-schema";
import { createMemoryConsentStore } from "../../src/consents/memory-store";
import { SERVICE_NAME } from "../../src/domain/constants";
import type { TProbe } from "../../src/health/readiness";
import type { TAppEnv } from "../../src/http/app-env";
import { createTelemetry } from "../../src/telemetry/telemetry";

export const FIXED_NOW = Date.UTC(2026, 9, 14, 3, 0, 0);
const NEVER_MS = 3_600_000;

export type THarness = {
	app: Hono<TAppEnv>;
	lines: Array<Record<string, unknown>>;
	spans: InMemorySpanExporter;
	metrics: () => Promise<ReadonlyArray<ResourceMetrics>>;
	drain: () => void;
};

export type THarnessOptions = {
	env?: Readonly<Record<string, string>>;
	probes?: ReadonlyArray<TProbe>;
	store?: TConsentStore;
};

export const createHarness = (options: THarnessOptions = {}): THarness => {
	const lines: Array<Record<string, unknown>> = [];
	const logger = createLogger({
		service: SERVICE_NAME,
		version: APP_VERSION,
		env: "test",
		level: LOG_LEVEL.DEBUG,
		now: () => FIXED_NOW,
		sink: (line) => lines.push(JSON.parse(line) as Record<string, unknown>),
	});
	const spans = new InMemorySpanExporter();
	const exporter = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
	const reader = new PeriodicExportingMetricReader({ exporter, exportIntervalMillis: NEVER_MS });
	const telemetry = createTelemetry({
		serviceName: SERVICE_NAME,
		version: APP_VERSION,
		environment: "test",
		spanProcessors: [new SimpleSpanProcessor(spans)],
		metricReaders: [reader],
	});
	let sequence = 0;
	const lifecycle = createLifecycle(() => FIXED_NOW);
	const app = createApp({
		config: parseConfig({ APP_ENV: "test", ...options.env }),
		logger,
		telemetry,
		store:
			options.store ??
			createMemoryConsentStore({
				now: () => FIXED_NOW,
				newId: (): string => {
					sequence += 1;
					return `con_test${sequence}`;
				},
			}),
		probes: options.probes ?? [],
		lifecycle,
		now: () => FIXED_NOW,
	});
	return {
		app,
		lines,
		spans,
		metrics: async (): Promise<ReadonlyArray<ResourceMetrics>> => {
			await reader.forceFlush();
			return exporter.getMetrics();
		},
		drain: lifecycle.drain,
	};
};

export const jsonRequest = (path: string, body: unknown, headers: Record<string, string> = {}): Request =>
	new Request(`http://localhost${path}`, {
		method: "POST",
		headers: { "content-type": "application/json", ...headers },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});

export const SUBJECT = "subj_7f3a9c21d4";
