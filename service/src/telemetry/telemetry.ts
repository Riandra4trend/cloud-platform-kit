import type { Histogram, Meter, Tracer } from "@opentelemetry/api";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { MeterProvider, type MetricReader, PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import {
	BasicTracerProvider,
	BatchSpanProcessor,
	type SpanExporter,
	type SpanProcessor,
} from "@opentelemetry/sdk-trace-base";
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from "@opentelemetry/semantic-conventions";

export const METRIC_NAME = {
	REQUEST_DURATION: "http.server.request.duration",
	CONSENTS_RECORDED: "consents.recorded",
} as const;

export const ENVIRONMENT_ATTRIBUTE = "deployment.environment.name";
const SECONDS = "s";
const COUNT = "{consent}";
const EXPORT_INTERVAL_MS = 30_000;
const TRACES_PATH = "/v1/traces";
const METRICS_PATH = "/v1/metrics";
const DURATION_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];

export type TTelemetry = {
	tracer: Tracer;
	meter: Meter;
	requestDuration: Histogram;
	consentsRecorded: ReturnType<Meter["createCounter"]>;
	shutdown: () => Promise<void>;
};

export type TTelemetryOptions = {
	serviceName: string;
	version: string;
	environment: string;
	spanProcessors: ReadonlyArray<SpanProcessor>;
	metricReaders: ReadonlyArray<MetricReader>;
};

export const createTelemetry = (options: TTelemetryOptions): TTelemetry => {
	const resource = resourceFromAttributes({
		[ATTR_SERVICE_NAME]: options.serviceName,
		[ATTR_SERVICE_VERSION]: options.version,
		[ENVIRONMENT_ATTRIBUTE]: options.environment,
	});
	const tracerProvider = new BasicTracerProvider({ resource, spanProcessors: [...options.spanProcessors] });
	const meterProvider = new MeterProvider({ resource, readers: [...options.metricReaders] });
	const meter = meterProvider.getMeter(options.serviceName, options.version);
	return {
		tracer: tracerProvider.getTracer(options.serviceName, options.version),
		meter,
		requestDuration: meter.createHistogram(METRIC_NAME.REQUEST_DURATION, {
			unit: SECONDS,
			advice: { explicitBucketBoundaries: DURATION_BUCKETS },
		}),
		consentsRecorded: meter.createCounter(METRIC_NAME.CONSENTS_RECORDED, { unit: COUNT }),
		shutdown: async (): Promise<void> => {
			await Promise.all([tracerProvider.shutdown(), meterProvider.shutdown()]);
		},
	};
};

export const otlpExporters = (
	endpoint: string,
): { spanProcessors: ReadonlyArray<SpanProcessor>; metricReaders: ReadonlyArray<MetricReader> } => {
	const traces: SpanExporter = new OTLPTraceExporter({ url: `${endpoint}${TRACES_PATH}` });
	const metrics = new OTLPMetricExporter({ url: `${endpoint}${METRICS_PATH}` });
	return {
		spanProcessors: [new BatchSpanProcessor(traces)],
		metricReaders: [
			new PeriodicExportingMetricReader({ exporter: metrics, exportIntervalMillis: EXPORT_INTERVAL_MS }),
		],
	};
};

export const noExporters = (): {
	spanProcessors: ReadonlyArray<SpanProcessor>;
	metricReaders: ReadonlyArray<MetricReader>;
} => ({
	spanProcessors: [],
	metricReaders: [],
});
