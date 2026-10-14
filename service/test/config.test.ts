import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { parseConfig, telemetryEnabled } from "../src/config";

describe("service configuration", () => {
	it("applies safe defaults for a local run", () => {
		const config = parseConfig({});
		expect(config).toMatchObject({ APP_ENV: "local", PORT: 8080, DB_PORT: 5432, SHUTDOWN_GRACE_MS: 10_000 });
		expect(telemetryEnabled(config)).toBe(false);
	});

	it("turns telemetry on only with a collector endpoint and without the SDK kill switch", () => {
		expect(telemetryEnabled(parseConfig({ OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318" }))).toBe(
			true,
		);
		expect(
			telemetryEnabled(
				parseConfig({ OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318", OTEL_SDK_DISABLED: "true" }),
			),
		).toBe(false);
	});

	it("refuses an invalid port or log level at startup", () => {
		expect(() => parseConfig({ PORT: "80000" })).toThrow(ZodError);
		expect(() => parseConfig({ LOG_LEVEL: "verbose" })).toThrow(ZodError);
	});
});
