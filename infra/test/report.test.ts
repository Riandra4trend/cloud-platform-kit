import {
	CHECK_OUTCOME,
	PRICE_FILE_STATUS,
	platformReportSchema,
	type TEnvironmentReport,
} from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { stacksOfStage, synthesizedStacks } from "../src/report/assembly-reader";
import { costEstimate, HOURS_PER_MONTH, PRICE_KEY } from "../src/report/cost-usage";
import { CURRENCY, priceFileStatus, type TPriceFile } from "../src/report/price-file";
import { assembly, report } from "./support/assembly";

const environment = (name: string): TEnvironmentReport | undefined =>
	A.find(report().environments, (entry) => entry.name === name) ?? undefined;

describe("platform report", () => {
	it("matches its own schema and covers the three environments", () => {
		const parsed = platformReportSchema.parse(report());
		expect(A.map(parsed.environments, (entry) => entry.name)).toEqual(["dev", "staging", "prod"]);
	});

	it("reads environment facts from the synthesized templates", () => {
		const prod = environment("prod")?.facts;
		const dev = environment("dev")?.facts;
		expect(prod).toMatchObject({
			natGateways: 3,
			multiAz: true,
			databaseDeletionProtection: true,
			wafMode: "block",
		});
		expect(dev).toMatchObject({
			natGateways: 1,
			multiAz: false,
			databaseDeletionProtection: false,
			wafMode: "count",
		});
		expect(prod?.databaseEngineVersion).toBe("17");
		expect(prod?.trailLockMode).toBe("COMPLIANCE");
	});

	it("counts every recorded check outcome per resource and per rule", () => {
		const prod = environment("prod");
		const totals = prod?.policy.totals;
		expect(totals?.fail).toBe(0);
		expect((totals?.pass ?? 0) + (totals?.acknowledged ?? 0)).toBe(
			A.reduce(prod?.policy.rules ?? [], 0, (sum, rule) => sum + rule.counts.pass + rule.counts.acknowledged),
		);
		const findings = prod?.policy.findings ?? [];
		expect(
			A.every(
				findings,
				(finding) => finding.outcome === CHECK_OUTCOME.ACKNOWLEDGED && finding.reason !== null,
			),
		).toBe(true);
	});

	it("lists every stack as approved for residency and the edge origin as public", () => {
		const residency = environment("prod")?.residency;
		expect(A.every(residency?.stacks ?? [], (stack) => stack.approved)).toBe(true);
		expect(A.map(residency?.edgeOrigins ?? [], (origin) => origin.classification)).toEqual(["public"]);
	});

	it("estimates monthly usage from the templates and prices it only from the owner's price file", () => {
		const prod = environment("prod");
		const unpriced = prod?.cost;
		expect(unpriced?.priceFileStatus).toBe(PRICE_FILE_STATUS.MISSING);
		expect(unpriced?.monthlyTotal).toBeNull();
		const nat = A.find(unpriced?.lines ?? [], (line) => line.item === PRICE_KEY.NAT_HOUR);
		expect(nat?.monthlyQuantity).toBe(3 * HOURS_PER_MONTH);
		const stacks = stacksOfStage(synthesizedStacks(assembly()), "Prod");
		const keys = A.map(unpriced?.lines ?? [], (line) => line.item);
		const prices: TPriceFile = {
			currency: CURRENCY.IDR,
			source: "synthetic test prices",
			capturedOn: "2026-10-01",
			prices: Object.fromEntries(A.map(keys, (key) => [key, 1000])),
		};
		expect(priceFileStatus(prices, keys)).toBe(PRICE_FILE_STATUS.COMPLETE);
		const priced = costEstimate(prod?.facts ?? ({} as never), stacks, prices);
		const expected = A.reduce(unpriced?.lines ?? [], 0, (sum, line) => sum + line.monthlyQuantity * 1000);
		expect(priced.monthlyTotal).toBeCloseTo(expected, 0);
		const partial = { ...prices, prices: { [PRICE_KEY.NAT_HOUR]: 1000 } };
		expect(costEstimate(prod?.facts ?? ({} as never), stacks, partial).monthlyTotal).toBeNull();
	});
});
