import { A, D } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { contrastRatio, parseHex } from "./contrast";
import { SHAPE_STROKE, STATUS_GLYPH, STATUS_KIND } from "./glyphs";
import { BLUEPRINT_COLOR, MIN_CONTRAST } from "./tokens";

const SURFACES = [BLUEPRINT_COLOR.PAPER, BLUEPRINT_COLOR.PANEL] as const;

describe("Blueprint tokens", () => {
	it("keeps the brief's hex values for the named roles", () => {
		expect(BLUEPRINT_COLOR.SLATE).toBe("#0f172a");
		expect(BLUEPRINT_COLOR.PAPER).toBe("#f8fafc");
		expect(BLUEPRINT_COLOR.SKY).toBe("#0284c7");
		expect(BLUEPRINT_COLOR.EMERALD).toBe("#059669");
		expect(BLUEPRINT_COLOR.AMBER).toBe("#d97706");
		expect(BLUEPRINT_COLOR.ROSE).toBe("#e11d48");
		expect(BLUEPRINT_COLOR.GRID).toBe("#cbd5e1");
	});

	it("gives text colors at least 4.5:1 on every surface", () => {
		A.forEach([BLUEPRINT_COLOR.SLATE, BLUEPRINT_COLOR.MUTED], (text) => {
			A.forEach(SURFACES, (surface) => {
				expect(contrastRatio(text, surface)).toBeGreaterThanOrEqual(MIN_CONTRAST.TEXT);
			});
		});
	});

	it("gives sky and the status colors at least 3:1 as strokes and glyphs", () => {
		A.forEach(
			[BLUEPRINT_COLOR.SKY, BLUEPRINT_COLOR.EMERALD, BLUEPRINT_COLOR.AMBER, BLUEPRINT_COLOR.ROSE],
			(stroke) => {
				A.forEach(SURFACES, (surface) => {
					expect(contrastRatio(stroke, surface)).toBeGreaterThanOrEqual(MIN_CONTRAST.NON_TEXT);
				});
			},
		);
	});

	it("keeps slate labels readable on the tinted status backgrounds", () => {
		A.forEach(
			[
				BLUEPRINT_COLOR.EMERALD_WASH,
				BLUEPRINT_COLOR.AMBER_WASH,
				BLUEPRINT_COLOR.ROSE_WASH,
				BLUEPRINT_COLOR.SKY_WASH,
			],
			(wash) => {
				expect(contrastRatio(BLUEPRINT_COLOR.SLATE, wash)).toBeGreaterThanOrEqual(MIN_CONTRAST.TEXT);
			},
		);
	});

	it("computes the WCAG ratio for black on white", () => {
		expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
		expect(() => parseHex("slate")).toThrow(RangeError);
	});
});

describe("shape language", () => {
	it("reserves sky for compute and the status colors for check glyphs", () => {
		const skyShapes = A.filter(D.toPairs(SHAPE_STROKE), ([, stroke]) => stroke === BLUEPRINT_COLOR.SKY);
		expect(A.map(skyShapes, ([kind]) => kind)).toEqual(["compute"]);
		expect(STATUS_GLYPH[STATUS_KIND.PASS].stroke).toBe(BLUEPRINT_COLOR.EMERALD);
		expect(STATUS_GLYPH[STATUS_KIND.WARN].stroke).toBe(BLUEPRINT_COLOR.AMBER);
		expect(STATUS_GLYPH[STATUS_KIND.FAIL].stroke).toBe(BLUEPRINT_COLOR.ROSE);
	});

	it("draws every status with a distinct shape so color is never the only signal", () => {
		const outlines = A.map(D.values(STATUS_GLYPH), (glyph) => A.join(glyph.paths, " "));
		expect(new Set(outlines).size).toBe(A.length(outlines));
	});
});
