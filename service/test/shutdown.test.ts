import { createLogger, LOG_LEVEL } from "@cpk/contracts/logging";
import { describe, expect, it, vi } from "vitest";
import { createLifecycle } from "../src/bootstrap";
import { EXIT_CODE, gracefulShutdown, type TClosable } from "../src/shutdown";

const quietLogger = createLogger({ service: "test", version: "0.1.0", env: "test", level: LOG_LEVEL.SILENT });

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

describe("graceful shutdown on SIGTERM", () => {
	it("drains, stops accepting connections, flushes telemetry, then exits cleanly", async () => {
		const lifecycle = createLifecycle(() => 0);
		const order: Array<string> = [];
		const server: TClosable = {
			close: (callback): void => {
				order.push("close");
				callback();
			},
		};
		const exit = vi.fn();
		gracefulShutdown({
			server,
			logger: quietLogger,
			drain: lifecycle.drain,
			flushTelemetry: async (): Promise<void> => {
				order.push("flush");
			},
			graceMs: 10_000,
			exit,
			schedule: () => ({ unref: (): void => undefined }),
		})();
		await settle();
		expect(lifecycle.isDraining()).toBe(true);
		expect(order).toEqual(["close", "flush"]);
		expect(exit).toHaveBeenCalledWith(EXIT_CODE.OK);
	});

	it("still exits cleanly when the telemetry flush fails", async () => {
		const exit = vi.fn();
		gracefulShutdown({
			server: { close: (callback): void => callback() },
			logger: quietLogger,
			drain: (): void => undefined,
			flushTelemetry: (): Promise<void> => Promise.reject(new Error("collector unreachable")),
			graceMs: 10_000,
			exit,
			schedule: () => ({ unref: (): void => undefined }),
		})();
		await settle();
		await settle();
		expect(exit).toHaveBeenCalledWith(EXIT_CODE.OK);
	});

	it("forces exit with a failure code when connections outlive the grace period", () => {
		const exit = vi.fn();
		const scheduled: Array<() => void> = [];
		gracefulShutdown({
			server: { close: (): void => undefined },
			logger: quietLogger,
			drain: (): void => undefined,
			flushTelemetry: (): Promise<void> => Promise.resolve(),
			graceMs: 25,
			exit,
			schedule: (callback) => {
				scheduled.push(callback);
				return { unref: (): void => undefined };
			},
		})();
		expect(exit).not.toHaveBeenCalled();
		scheduled[0]?.();
		expect(exit).toHaveBeenCalledWith(EXIT_CODE.FAILED);
	});
});
