import { A } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import type { TConsentStore } from "../src/consents/consent-schema";
import { ALLOWED_SPAN_ATTRIBUTES } from "../src/http/tracing";
import { createHarness, jsonRequest, SUBJECT } from "./support/harness";

const TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736";
const TRACEPARENT = `00-${TRACE_ID}-00f067aa0ba902b7-01`;

const failingStore: TConsentStore = {
	record: () => {
		throw new Error("connect postgres://platform_admin:s3cret@db.internal:5432/app refused");
	},
	latestFor: () => [],
};

describe("tracing, metrics and structured logs", () => {
	it("creates one server span per request, named by method and route, continuing the caller's trace", async () => {
		const harness = createHarness();
		await harness.app.request(
			jsonRequest(
				"/v1/consents",
				{ subject_id: SUBJECT, purpose: "service", granted: true, channel: "web" },
				{ traceparent: TRACEPARENT },
			),
		);
		const [span] = harness.spans.getFinishedSpans();
		expect(span?.name).toBe("POST /v1/consents");
		expect(span?.spanContext().traceId).toBe(TRACE_ID);
		expect(span?.attributes["http.response.status_code"]).toBe(201);
	});

	it("records only route-level attributes: no client address, user agent, query string or subject id", async () => {
		const harness = createHarness();
		await harness.app.request(`/v1/consents/${SUBJECT}?email=siti.rahayu%40example.com`, {
			headers: { "user-agent": "Mozilla/5.0", "x-forwarded-for": "203.0.113.7" },
		});
		const [span] = harness.spans.getFinishedSpans();
		expect(Object.keys(span?.attributes ?? {}).sort()).toEqual([...ALLOWED_SPAN_ATTRIBUTES].sort());
		expect(JSON.stringify(span?.attributes)).not.toContain(SUBJECT);
		expect(span?.attributes["http.route"]).toBe("/v1/consents/:subjectId");
	});

	it("records request duration by route and status", async () => {
		const harness = createHarness();
		await harness.app.request("/health");
		await harness.app.request("/health");
		const metrics = await harness.metrics();
		const scope = A.head(A.flat(A.map(metrics, (resource) => resource.scopeMetrics)));
		const duration = A.find(
			scope?.metrics ?? [],
			(metric) => metric.descriptor.name === "http.server.request.duration",
		);
		const points = (duration?.dataPoints ?? []) as ReadonlyArray<{
			attributes: Record<string, unknown>;
			value: { count: number };
		}>;
		const point = A.head(points);
		expect(point?.attributes).toEqual({
			"http.request.method": "GET",
			"http.route": "/health",
			"http.response.status_code": 200,
		});
		expect(point?.value.count).toBe(2);
	});

	it("writes one JSON access log line per request with the version, request id, trace id and route template", async () => {
		const harness = createHarness();
		await harness.app.request(`/v1/consents/${SUBJECT}`, { headers: { "x-request-id": "req-log-000001" } });
		const access = A.find(harness.lines, (line) => line.msg === "http.request");
		expect(access).toMatchObject({
			level: "info",
			service: "reference-service",
			version: "0.1.0",
			request_id: "req-log-000001",
			route: "/v1/consents/:subjectId",
			status: 404,
		});
		expect(access?.trace_id).toBe(A.head(harness.spans.getFinishedSpans())?.spanContext().traceId);
		expect(JSON.stringify(harness.lines)).not.toContain(SUBJECT);
	});

	it("hides internal errors from the client and redacts credentials in the log", async () => {
		const harness = createHarness({ store: failingStore });
		const response = await harness.app.request(
			jsonRequest("/v1/consents", { subject_id: SUBJECT, purpose: "service", granted: true, channel: "web" }),
		);
		expect(response.status).toBe(500);
		const body = JSON.stringify(await response.json());
		expect(body).toContain("internal_error");
		expect(body).not.toContain("postgres");
		const logged = JSON.stringify(harness.lines);
		expect(logged).toContain("http.unhandled_error");
		expect(logged).not.toContain("s3cret");
		expect(A.head(harness.spans.getFinishedSpans())?.status.code).toBe(2);
	});
});
