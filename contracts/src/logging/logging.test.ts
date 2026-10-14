import { describe, expect, it } from "vitest";
import { createLogger, LOG_LEVEL, logLevelFrom } from "./logger";
import { REDACTED, redactFields, redactString } from "./redact";

const FIXED_NOW = Date.UTC(2026, 9, 14, 2, 30, 0);

const captureLogger = (): {
	lines: Array<Record<string, unknown>>;
	logger: ReturnType<typeof createLogger>;
} => {
	const lines: Array<Record<string, unknown>> = [];
	const logger = createLogger({
		service: "unit-test",
		version: "0.1.0",
		env: "test",
		level: LOG_LEVEL.INFO,
		now: () => FIXED_NOW,
		sink: (line) => lines.push(JSON.parse(line)),
	});
	return { lines, logger };
};

describe("structured logger", () => {
	it("writes one JSON object per line with the version and environment", () => {
		const { lines, logger } = captureLogger();
		logger.info("synth.finished", { stacks: 18 });
		expect(lines).toEqual([
			{
				ts: "2026-10-14T02:30:00.000Z",
				level: "info",
				service: "unit-test",
				version: "0.1.0",
				env: "test",
				msg: "synth.finished",
				stacks: 18,
			},
		]);
	});

	it("drops lines below the configured level and keeps child fields", () => {
		const { lines, logger } = captureLogger();
		logger.debug("ignored");
		logger.child({ request_id: "req-1" }).warn("slow", { duration_ms: 1200 });
		expect(lines).toHaveLength(1);
		expect(lines[0]).toMatchObject({ level: "warn", request_id: "req-1", duration_ms: 1200 });
	});

	it("falls back to a default level for unknown values", () => {
		expect(logLevelFrom("verbose", LOG_LEVEL.INFO)).toBe(LOG_LEVEL.INFO);
		expect(logLevelFrom("debug", LOG_LEVEL.INFO)).toBe(LOG_LEVEL.DEBUG);
	});
});

describe("redaction", () => {
	it("redacts sensitive keys whatever their case or separators", () => {
		expect(
			redactFields({ Authorization: "Bearer abc", "x-api-key": "k", email: "x", stack: "Prod-Data" }),
		).toEqual({ Authorization: REDACTED, "x-api-key": REDACTED, email: REDACTED, stack: "Prod-Data" });
	});

	it("redacts personal data and credentials inside free text", () => {
		const text =
			"contact siti.rahayu@example.com or +62 812-0000-0000, NIK 3171000000000001, key AKIAEXAMPLE000000000";
		const redacted = redactString(text);
		expect(redacted).not.toContain("siti.rahayu@example.com");
		expect(redacted).not.toContain("812-0000-0000");
		expect(redacted).not.toContain("3171000000000001");
		expect(redacted).not.toContain("AKIAEXAMPLE000000000");
	});

	it("redacts connection strings and nested errors", () => {
		const fields = redactFields({
			err: new Error("connect postgres://platform_admin:s3cret@db.internal:5432/app failed"),
			nested: { password: "hunter2", region: "ap-southeast-3" },
		});
		expect(JSON.stringify(fields)).not.toContain("s3cret");
		expect(fields.nested).toEqual({ password: REDACTED, region: "ap-southeast-3" });
	});
});
