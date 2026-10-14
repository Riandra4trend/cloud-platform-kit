import { describe, expect, it } from "vitest";
import { loadReport, REPORT_ERROR, REPORT_STATUS, REPORT_URL } from "../hooks/usePlatformReport";
import { fixtureReport } from "./fixture-report";

const respond =
	(status: number, body: unknown): (() => Promise<Response>) =>
	() =>
		Promise.resolve(
			new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }),
		);

describe("loading the platform report", () => {
	it("reads the report next to the page", () => {
		expect(REPORT_URL).toBe("./data/platform-report.json");
	});

	it("accepts a report that matches the shared schema", async () => {
		const state = await loadReport(respond(200, fixtureReport()));
		expect(state.status).toBe(REPORT_STATUS.READY);
	});

	it("reports a missing file, an invalid shape and an unreachable server as distinct errors", async () => {
		expect(await loadReport(respond(404, {}))).toEqual({
			status: REPORT_STATUS.ERROR,
			reason: REPORT_ERROR.MISSING,
		});
		expect(await loadReport(respond(200, { environments: [] }))).toEqual({
			status: REPORT_STATUS.ERROR,
			reason: REPORT_ERROR.INVALID,
		});
		expect(await loadReport(() => Promise.reject(new TypeError("offline")))).toEqual({
			status: REPORT_STATUS.ERROR,
			reason: REPORT_ERROR.UNREACHABLE,
		});
	});
});
