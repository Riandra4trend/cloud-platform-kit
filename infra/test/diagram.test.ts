import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BLUEPRINT_COLOR } from "@cpk/blueprint";
import { describe, expect, it } from "vitest";
import { diagram } from "./support/assembly";

const count = (svg: string, pattern: RegExp): number => svg.match(pattern)?.length ?? 0;
const TITLE_OF = (title: string): RegExp => new RegExp(`>${title}</text>`, "g");

describe("architecture diagram generated from the templates", () => {
	it("draws one NAT gateway per zone in production and a single one in development", () => {
		expect(count(diagram("prod"), TITLE_OF("NAT gateway"))).toBe(3);
		expect(count(diagram("dev"), TITLE_OF("NAT gateway"))).toBe(1);
	});

	it("draws the synchronous standby only where the database is Multi-AZ", () => {
		expect(diagram("prod")).toContain("standby, synchronous");
		expect(diagram("dev")).not.toContain("standby, synchronous");
	});

	it("labels connectors with ports and protocols read from the templates", () => {
		const svg = diagram("prod");
		expect(svg).toContain("HTTP 8080");
		expect(svg).toContain("TCP 5432, TLS required");
		expect(svg).toContain("HTTPS 443");
	});

	it("uses the Blueprint shape language and no images or vendor logos", () => {
		const svg = diagram("prod");
		expect(svg).not.toContain("<image");
		expect(count(svg, /data-shape="compute"/g)).toBe(4);
		expect(count(svg, /data-shape="datastore"/g)).toBeGreaterThanOrEqual(5);
		expect(svg).toContain(`stroke="${BLUEPRINT_COLOR.SKY}"`);
		expect(svg).toContain(BLUEPRINT_COLOR.PAPER);
	});

	it("keeps docs/architecture.svg identical to the production diagram the code draws", () => {
		const committed = readFileSync(join(import.meta.dirname, "..", "..", "docs", "architecture.svg"), "utf8");
		expect(committed).toBe(diagram("prod"));
	});
});
