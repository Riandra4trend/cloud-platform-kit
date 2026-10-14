import { A } from "@mobily/ts-belt";
import { stringify } from "yaml";
import { COLLECTOR_HTTP_PORT } from "../../app/naming";

export const PERSONAL_ATTRIBUTES: ReadonlyArray<string> = [
	"client.address",
	"http.client_ip",
	"user_agent.original",
	"http.user_agent",
	"enduser.id",
	"url.query",
	"url.full",
	"http.request.header.authorization",
	"http.request.header.cookie",
];

export const COLLECTOR_COMPONENT = {
	OTLP: "otlp",
	MEMORY_LIMITER: "memory_limiter",
	DROP_PERSONAL: "attributes/drop-personal-data",
	RESOURCE: "resource",
	BATCH: "batch",
	XRAY: "awsxray",
	EMF: "awsemf",
	HEALTH: "health_check",
} as const;

const DELETE = "delete";
const UPSERT = "upsert";
const ENVIRONMENT_ATTRIBUTE = "deployment.environment.name";

export type TCollectorSettings = {
	region: string;
	environment: string;
	metricNamespace: string;
	metricLogGroup: string;
};

const PIPELINE_PROCESSORS = [
	COLLECTOR_COMPONENT.MEMORY_LIMITER,
	COLLECTOR_COMPONENT.DROP_PERSONAL,
	COLLECTOR_COMPONENT.RESOURCE,
	COLLECTOR_COMPONENT.BATCH,
];

export const collectorConfig = (settings: TCollectorSettings): Record<string, unknown> => ({
	extensions: { [COLLECTOR_COMPONENT.HEALTH]: {} },
	receivers: {
		[COLLECTOR_COMPONENT.OTLP]: { protocols: { http: { endpoint: `127.0.0.1:${COLLECTOR_HTTP_PORT}` } } },
	},
	processors: {
		[COLLECTOR_COMPONENT.MEMORY_LIMITER]: {
			check_interval: "1s",
			limit_percentage: 80,
			spike_limit_percentage: 25,
		},
		[COLLECTOR_COMPONENT.DROP_PERSONAL]: {
			actions: A.map(PERSONAL_ATTRIBUTES, (key) => ({ key, action: DELETE })),
		},
		[COLLECTOR_COMPONENT.RESOURCE]: {
			attributes: [{ key: ENVIRONMENT_ATTRIBUTE, value: settings.environment, action: UPSERT }],
		},
		[COLLECTOR_COMPONENT.BATCH]: { timeout: "5s" },
	},
	exporters: {
		[COLLECTOR_COMPONENT.XRAY]: { region: settings.region },
		[COLLECTOR_COMPONENT.EMF]: {
			region: settings.region,
			namespace: settings.metricNamespace,
			log_group_name: settings.metricLogGroup,
		},
	},
	service: {
		extensions: [COLLECTOR_COMPONENT.HEALTH],
		pipelines: {
			traces: {
				receivers: [COLLECTOR_COMPONENT.OTLP],
				processors: PIPELINE_PROCESSORS,
				exporters: [COLLECTOR_COMPONENT.XRAY],
			},
			metrics: {
				receivers: [COLLECTOR_COMPONENT.OTLP],
				processors: PIPELINE_PROCESSORS,
				exporters: [COLLECTOR_COMPONENT.EMF],
			},
		},
	},
});

export const collectorConfigYaml = (settings: TCollectorSettings): string =>
	stringify(collectorConfig(settings));
