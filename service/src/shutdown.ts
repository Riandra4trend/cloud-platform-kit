import type { TLogger } from "@cpk/contracts/logging";
import { LOG_EVENT } from "./platform/log-events";

export const EXIT_CODE = { OK: 0, FAILED: 1 } as const;

export type TClosable = { close: (callback: () => void) => unknown };
export type TTimer = { unref: () => unknown };

export type TShutdownDependencies = {
	server: TClosable;
	logger: TLogger;
	drain: () => void;
	flushTelemetry: () => Promise<void>;
	graceMs: number;
	exit: (code: number) => void;
	schedule: (callback: () => void, delayMs: number) => TTimer;
};

export const gracefulShutdown =
	(deps: TShutdownDependencies): (() => void) =>
	(): void => {
		deps.drain();
		deps.logger.info(LOG_EVENT.SERVER_DRAINING, { grace_ms: deps.graceMs });
		deps.schedule(() => deps.exit(EXIT_CODE.FAILED), deps.graceMs).unref();
		deps.server.close(() => {
			deps
				.flushTelemetry()
				.catch((error: unknown) => deps.logger.warn(LOG_EVENT.TELEMETRY_FLUSH_FAILED, { err: error }))
				.finally(() => {
					deps.logger.info(LOG_EVENT.SERVER_STOPPED);
					deps.exit(EXIT_CODE.OK);
				});
		});
	};
