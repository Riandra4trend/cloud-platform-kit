import { CHECK_OUTCOME, CHECK_PACK } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { ACKNOWLEDGMENT } from "../src/messages/policy/acknowledgments";
import { acknowledgments, ledger, validationReport } from "./support/assembly";

const MINIMUM_REASON_WORDS = 12;
const EXPECTED_PACKS = [CHECK_PACK.AWS_SOLUTIONS, CHECK_PACK.PLATFORM];
const PLATFORM_RULES = ["CPK-ENC1", "CPK-ENC2", "CPK-TAG1", "CPK-S3P1", "CPK-DEL1", "CPK-DEL2"];

const wordCount = (text: string): number => text.trim().split(/\s+/).length;

describe("policy as code", () => {
	it("passes cdk-nag AwsSolutions and the platform pack with no open findings in any environment", () => {
		const report = validationReport();
		const open = A.flat(A.map(report.pluginReports, (plugin) => plugin.violations));
		expect(open).toEqual([]);
		const failing = A.filter(
			ledger(),
			(entry) => entry.outcome === CHECK_OUTCOME.FAIL || entry.outcome === CHECK_OUTCOME.WARNING,
		);
		expect(failing).toEqual([]);
	});

	it("evaluates both packs and every platform rule, recording each outcome", () => {
		const entries = ledger();
		A.forEach(EXPECTED_PACKS, (pack) => {
			expect(A.some(entries, (entry) => entry.pack === pack)).toBe(true);
		});
		A.forEach(PLATFORM_RULES, (rule) => {
			expect(
				A.some(entries, (entry) => entry.ruleId.startsWith(rule)),
				rule,
			).toBe(true);
		});
		expect(A.length(A.filter(entries, (entry) => entry.outcome === CHECK_OUTCOME.PASS))).toBeGreaterThan(400);
	});

	it("records a written reason on every acknowledged finding", () => {
		const acknowledged = A.filter(ledger(), (entry) => entry.outcome === CHECK_OUTCOME.ACKNOWLEDGED);
		expect(A.length(acknowledged)).toBeGreaterThan(0);
		A.forEach(acknowledged, (entry) => {
			expect(entry.reason, entry.ruleId).not.toBeNull();
			expect(wordCount(entry.reason ?? ""), entry.ruleId).toBeGreaterThanOrEqual(MINIMUM_REASON_WORDS);
		});
	});

	it("keeps every acknowledgment in one catalogue with a substantive reason", () => {
		A.forEach(Object.values(ACKNOWLEDGMENT), (entry) => {
			expect(wordCount(entry.reason), entry.id).toBeGreaterThanOrEqual(MINIMUM_REASON_WORDS);
		});
	});

	it("leaves no stale acknowledgment that no longer suppresses a finding", () => {
		const { declared, stale } = acknowledgments();
		expect(A.length(declared)).toBeGreaterThan(0);
		expect(stale).toEqual([]);
	});

	it("acknowledges single-zone databases outside production only", () => {
		const singleZone = A.filter(
			ledger(),
			(entry) => entry.ruleId === ACKNOWLEDGMENT.SINGLE_AZ_OUTSIDE_PRODUCTION.id,
		);
		expect([...A.map(singleZone, (entry) => `${entry.stage}:${entry.outcome}`)].sort()).toEqual([
			"Dev:acknowledged",
			"Prod:pass",
			"Staging:acknowledged",
		]);
	});
});
