import { createConnection } from "node:net";
import { A } from "@mobily/ts-belt";
import { CHECK_STATUS, type TCheckStatus, type TDependency } from "../domain/constants";

export type TCheckResult = {
	name: TDependency;
	status: TCheckStatus;
	duration_ms: number;
};

export type TProbe = () => Promise<TCheckResult>;

const SOCKET_EVENT = { CONNECT: "connect", TIMEOUT: "timeout", ERROR: "error" } as const;

export const tcpProbe =
	(
		name: TDependency,
		host: string | undefined,
		port: number,
		timeoutMs: number,
		now: () => number = Date.now,
	): TProbe =>
	(): Promise<TCheckResult> => {
		if (host === undefined) {
			return Promise.resolve({ name, status: CHECK_STATUS.SKIPPED, duration_ms: 0 });
		}
		const started = now();
		return new Promise((resolve) => {
			const socket = createConnection({ host, port });
			const finish = (status: TCheckStatus): void => {
				socket.destroy();
				resolve({ name, status, duration_ms: now() - started });
			};
			socket.setTimeout(timeoutMs);
			socket.once(SOCKET_EVENT.CONNECT, () => finish(CHECK_STATUS.UP));
			socket.once(SOCKET_EVENT.TIMEOUT, () => finish(CHECK_STATUS.DOWN));
			socket.once(SOCKET_EVENT.ERROR, () => finish(CHECK_STATUS.DOWN));
		});
	};

export const runProbes = (probes: ReadonlyArray<TProbe>): Promise<ReadonlyArray<TCheckResult>> =>
	Promise.all(A.map(probes, (probe) => probe()));

export const allHealthy = (results: ReadonlyArray<TCheckResult>): boolean =>
	A.every(results, (result) => result.status !== CHECK_STATUS.DOWN);
