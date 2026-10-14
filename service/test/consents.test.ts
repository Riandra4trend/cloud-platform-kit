import { A } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { createHarness, jsonRequest, SUBJECT } from "./support/harness";

const consent = { subject_id: SUBJECT, purpose: "analytics", granted: true, channel: "mobile" };

describe("consent records", () => {
	it("records a consent and returns it with an id and timestamp", async () => {
		const response = await createHarness().app.request(jsonRequest("/v1/consents", consent));
		expect(response.status).toBe(201);
		expect(await response.json()).toEqual({
			consent: { ...consent, id: "con_test1", recorded_at: "2026-10-14T03:00:00.000Z" },
		});
	});

	it("returns the latest decision per purpose, so a withdrawal replaces the grant", async () => {
		const app = createHarness().app;
		await app.request(jsonRequest("/v1/consents", consent));
		await app.request(jsonRequest("/v1/consents", { ...consent, purpose: "service", channel: "web" }));
		await app.request(jsonRequest("/v1/consents", { ...consent, granted: false, channel: "branch" }));
		const response = await app.request(`/v1/consents/${SUBJECT}`);
		expect(response.status).toBe(200);
		const body = (await response.json()) as { consents: ReadonlyArray<Record<string, unknown>> };
		expect(body.consents).toEqual([
			expect.objectContaining({ purpose: "analytics", granted: false, channel: "branch", id: "con_test3" }),
			expect.objectContaining({ purpose: "service", granted: true }),
		]);
	});

	it("rejects invalid fields with 422 and one entry per field", async () => {
		const response = await createHarness().app.request(
			jsonRequest("/v1/consents", {
				subject_id: "Budi Santoso",
				purpose: "newsletter",
				granted: "yes",
				channel: "web",
			}),
		);
		expect(response.status).toBe(422);
		const body = (await response.json()) as {
			error: { code: string; details: ReadonlyArray<{ loc: unknown[] }> };
		};
		expect(body.error.code).toBe("validation_error");
		expect([...A.map(body.error.details, (issue) => issue.loc[0])].sort()).toEqual([
			"granted",
			"purpose",
			"subject_id",
		]);
	});

	it("refuses unknown fields such as a stray email address", async () => {
		const response = await createHarness().app.request(
			jsonRequest("/v1/consents", { ...consent, email: "siti.rahayu@example.com" }),
		);
		expect(response.status).toBe(422);
	});

	it("answers 415 for a body that is not JSON and 413 for an oversized one", async () => {
		const app = createHarness({ env: { MAX_BODY_BYTES: "256" } }).app;
		const form = await app.request(
			new Request("http://localhost/v1/consents", {
				method: "POST",
				headers: { "content-type": "text/plain" },
				body: "x",
			}),
		);
		expect(form.status).toBe(415);
		const huge = await app.request(jsonRequest("/v1/consents", { ...consent, padding: "x".repeat(400) }));
		expect(huge.status).toBe(413);
		const broken = await app.request(jsonRequest("/v1/consents", "{not json"));
		expect(broken.status).toBe(422);
	});

	it("answers 404 with its own code when nothing is recorded, and validates the subject id in the path", async () => {
		const app = createHarness().app;
		const missing = await app.request(`/v1/consents/${SUBJECT}`);
		expect(missing.status).toBe(404);
		expect(((await missing.json()) as { error: { code: string } }).error.code).toBe("consent_not_found");
		const malformed = await app.request("/v1/consents/BUDI");
		expect(malformed.status).toBe(422);
	});

	it("answers unknown paths with the not_found envelope and the request id", async () => {
		const response = await createHarness().app.request("/v1/unknown", {
			headers: { "x-request-id": "req-unknown-01" },
		});
		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({
			error: {
				code: "not_found",
				message: "No resource exists at this path.",
				details: null,
				request_id: "req-unknown-01",
			},
		});
	});
});
