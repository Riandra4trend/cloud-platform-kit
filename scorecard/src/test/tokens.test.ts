import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BLUEPRINT_COLOR } from "@cpk/blueprint";
import { A, D } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";

const CSS = readFileSync(join(import.meta.dirname, "..", "styles", "tokens.css"), "utf8");

const cssVariable = (name: string): string | undefined =>
	new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, "i").exec(CSS)?.[1]?.toLowerCase();

const kebab = (key: string): string => key.toLowerCase().replace(/_/g, "-");

describe("Blueprint tokens in CSS", () => {
	it("defines every Blueprint color as a CSS variable with the same hex value", () => {
		A.forEach(D.toPairs(BLUEPRINT_COLOR), ([key, hex]) => {
			expect(cssVariable(kebab(key)), key).toBe(hex);
		});
	});

	it("resets the default Tailwind palette so only Blueprint colors exist", () => {
		expect(CSS).toContain("--color-*: initial;");
	});

	it("sets Inter for text and JetBrains Mono for names", () => {
		expect(CSS).toMatch(/--font-sans:\s*"Inter Variable"/);
		expect(CSS).toMatch(/--font-mono:\s*"JetBrains Mono Variable"/);
	});
});
