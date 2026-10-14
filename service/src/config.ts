import { LOG_LEVEL } from "@cpk/contracts/logging";
import { D } from "@mobily/ts-belt";
import { z } from "zod";
import { SERVICE_NAME } from "./domain/constants";

const TRUE_TEXT = "true";
const FALSE_TEXT = "false";

const configSchema = z.object({
	APP_ENV: z.string().min(1).default("local"),
	HOST: z.string().min(1).default("0.0.0.0"),
	PORT: z.coerce.number().int().min(1).max(65_535).default(8080),
	LOG_LEVEL: z
		.enum([LOG_LEVEL.DEBUG, LOG_LEVEL.INFO, LOG_LEVEL.WARN, LOG_LEVEL.ERROR, LOG_LEVEL.SILENT])
		.optional(),
	DB_HOST: z.string().min(1).optional(),
	DB_PORT: z.coerce.number().int().min(1).max(65_535).default(5432),
	OTEL_SERVICE_NAME: z.string().min(1).default(SERVICE_NAME),
	OTEL_EXPORTER_OTLP_ENDPOINT: z.url().optional(),
	OTEL_SDK_DISABLED: z.enum([TRUE_TEXT, FALSE_TEXT]).default(FALSE_TEXT),
	SHUTDOWN_GRACE_MS: z.coerce.number().int().min(0).max(120_000).default(10_000),
	READINESS_TIMEOUT_MS: z.coerce.number().int().min(50).max(10_000).default(1000),
	MAX_BODY_BYTES: z.coerce.number().int().min(256).max(1_048_576).default(16_384),
});

export type TServiceConfig = z.infer<typeof configSchema>;

export const parseConfig = (env: Readonly<Record<string, string | undefined>>): TServiceConfig =>
	configSchema.parse(D.filter(env, (value) => value !== undefined && value.trim() !== ""));

export const telemetryEnabled = (config: TServiceConfig): boolean =>
	config.OTEL_SDK_DISABLED !== TRUE_TEXT && config.OTEL_EXPORTER_OTLP_ENDPOINT !== undefined;
