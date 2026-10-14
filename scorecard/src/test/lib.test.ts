import { ENVIRONMENT_NAME } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { comparisonRows } from "../features/environments/environment-rows";
import {
	formatDateWib,
	formatDuration,
	formatMoney,
	formatPercent,
	formatTarget,
	formatWindow,
	shortPath,
} from "../lib/format";
import { DEFAULT_ROUTE, parseHash, toHash } from "../lib/routes";
import { ENVIRONMENTS_MESSAGE, FACT_LABEL } from "../messages/environments/message";
import { fixtureEnvironment, fixtureReport } from "./fixture-report";

describe("routes", () => {
	it("reads environment and view from the hash, falling back to production overview", () => {
		expect(parseHash("#/dev/policy")).toEqual({ environment: "dev", view: "policy" });
		expect(parseHash("#/qa/unknown")).toEqual(DEFAULT_ROUTE);
		expect(parseHash("")).toEqual(DEFAULT_ROUTE);
		expect(toHash({ environment: "staging", view: "slo" })).toBe("#/staging/slo");
	});
});

describe("formatting", () => {
	it("formats SLO windows, ratios and durations the way the alarm table reads", () => {
		expect(formatWindow(5)).toBe("5 min");
		expect(formatWindow(360)).toBe("6 h");
		expect(formatWindow(4320)).toBe("3 d");
		expect(formatPercent(0.0144)).toBe("1.44%");
		expect(formatTarget(0.999)).toBe("99.9%");
		expect(formatDuration(51.84)).toBe("52 s");
		expect(formatDuration(259.2)).toBe("4 min 19 s");
	});

	it("shows times in Western Indonesian Time", () => {
		expect(formatDateWib("2026-10-14T01:30:00.000Z")).toBe("14 Oct 2026, 08:30 WIB");
	});

	it("formats Rupiah without decimals and dollars with cents", () => {
		expect(formatMoney(1_250_000, "IDR").replace(/\s/g, " ")).toBe("Rp 1.250.000");
		expect(formatMoney(1234.5, "USD")).toBe("US$1,234.50");
	});

	it("shortens long construct paths from the left", () => {
		expect(shortPath("Prod/Compute/TaskDefinition/TaskRole/DefaultPolicy/Resource", 2)).toBe(
			"…/DefaultPolicy/Resource",
		);
		expect(shortPath("Prod/Data", 3)).toBe("Prod/Data");
	});
});

describe("environment comparison", () => {
	it("shows the cross-region recovery copy only where a profile turned it on", () => {
		const report = fixtureReport();
		const prod = fixtureEnvironment(ENVIRONMENT_NAME.PROD, {
			recoveryRegion: "ap-southeast-1",
			recoveryCopyRetentionDays: 35,
		});
		const rows = comparisonRows([...A.take(report.environments, 2), prod]);
		const recovery = A.find(rows, (row) => row.label === FACT_LABEL.RECOVERY);
		expect(recovery?.values).toEqual([
			ENVIRONMENTS_MESSAGE.OFF,
			ENVIRONMENTS_MESSAGE.OFF,
			"ap-southeast-1, 35 d",
		]);
		expect(recovery?.differs).toBe(true);
	});
});
