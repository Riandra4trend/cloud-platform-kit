import { createServer, type Server } from "node:net";
import { A } from "@mobily/ts-belt";
import { afterEach, describe, expect, it } from "vitest";
import rootPackage from "../../package.json" with { type: "json" };
import { CHECK_STATUS, DEPENDENCY } from "../src/domain/constants";
import { tcpProbe } from "../src/health/readiness";
import { createHarness } from "./support/harness";

const servers: Array<Server> = [];

const listening = async (): Promise<number> => {
	const server = createServer((socket) => socket.end());
	servers.push(server);
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const address = server.address();
	return typeof address === "object" && address !== null ? address.port : 0;
};

const closedPort = async (): Promise<number> => {
	const port = await listening();
	await new Promise<void>((resolve) => servers.pop()?.close(() => resolve()));
	return port;
};

afterEach(async () => {
	await Promise.all(
		A.map(servers.splice(0), (server) => new Promise<void>((resolve) => server.close(() => resolve()))),
	);
});

describe("health and readiness", () => {
	it("serves the product version from the root package.json at /health", async () => {
		const response = await createHarness().app.request("/health");
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			status: "ok",
			service: "reference-service",
			version: rootPackage.version,
			environment: "test",
			uptime_seconds: 0,
		});
	});

	it("reports draining with 503 once shutdown starts, so the load balancer stops sending traffic", async () => {
		const harness = createHarness();
		harness.drain();
		const response = await harness.app.request("/health");
		expect(response.status).toBe(503);
		expect(await response.json()).toMatchObject({ status: "draining" });
	});

	it("is ready when the database port answers", async () => {
		const port = await listening();
		const harness = createHarness({ probes: [tcpProbe(DEPENDENCY.DATABASE, "127.0.0.1", port, 500)] });
		const response = await harness.app.request("/ready");
		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({
			status: "ready",
			checks: [{ name: "database", status: "up" }],
		});
	});

	it("is not ready, with the standard error envelope, when the database cannot be reached", async () => {
		const port = await closedPort();
		const harness = createHarness({ probes: [tcpProbe(DEPENDENCY.DATABASE, "127.0.0.1", port, 500)] });
		const response = await harness.app.request("/ready", { headers: { "x-request-id": "req-ready-0001" } });
		expect(response.status).toBe(503);
		const body = (await response.json()) as { error: Record<string, unknown> };
		expect(body.error).toMatchObject({ code: "not_ready", request_id: "req-ready-0001" });
		expect(JSON.stringify(body.error.details)).toContain(CHECK_STATUS.DOWN);
	});

	it("skips the database probe when no host is configured, for local runs", async () => {
		const result = await tcpProbe(DEPENDENCY.DATABASE, undefined, 5432, 500)();
		expect(result).toEqual({ name: "database", status: CHECK_STATUS.SKIPPED, duration_ms: 0 });
	});

	it("echoes a safe request id and replaces an unsafe one", async () => {
		const app = createHarness().app;
		const kept = await app.request("/health", { headers: { "x-request-id": "req-2026-10-14-abc" } });
		expect(kept.headers.get("x-request-id")).toBe("req-2026-10-14-abc");
		const replaced = await app.request("/health", { headers: { "x-request-id": "<script>" } });
		expect(replaced.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
	});
});
