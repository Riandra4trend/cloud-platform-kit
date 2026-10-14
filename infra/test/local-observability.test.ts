import { readFileSync } from "node:fs";
import { join } from "node:path";
import { A } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { COLLECTOR_COMPONENT, PERSONAL_ATTRIBUTES } from "../src/stacks/compute/collector-config";

const ROOT = join(import.meta.dirname, "..", "..");

const readYaml = <TValue>(...segments: ReadonlyArray<string>): TValue =>
	parse(readFileSync(join(ROOT, ...segments), "utf8")) as TValue;

type TCollector = {
	processors: Record<string, { actions?: ReadonlyArray<{ key: string; action: string }> }>;
	service: {
		pipelines: Record<string, { processors: ReadonlyArray<string>; exporters: ReadonlyArray<string> }>;
	};
};

describe("local observability stack", () => {
	it("drops the same personal attributes locally as the collector sidecar does on ECS", () => {
		const collector = readYaml<TCollector>("observability", "otel-collector.yaml");
		const deleted = A.map(
			collector.processors[COLLECTOR_COMPONENT.DROP_PERSONAL]?.actions ?? [],
			(action) => action.key,
		);
		expect(deleted).toEqual([...PERSONAL_ATTRIBUTES]);
		A.forEach(["traces", "metrics"], (pipeline) => {
			expect(collector.service.pipelines[pipeline]?.processors).toContain(COLLECTOR_COMPONENT.DROP_PERSONAL);
		});
	});

	it("sends traces to Jaeger and lets Prometheus scrape the collector's metrics", () => {
		const collector = readYaml<TCollector>("observability", "otel-collector.yaml");
		expect(collector.service.pipelines.traces?.exporters).toEqual(["otlp/jaeger"]);
		expect(collector.service.pipelines.metrics?.exporters).toEqual(["prometheus"]);
		const prometheus = readYaml<{
			scrape_configs: ReadonlyArray<{ static_configs: ReadonlyArray<{ targets: ReadonlyArray<string> }> }>;
		}>("observability", "prometheus.yml");
		expect(prometheus.scrape_configs[0]?.static_configs[0]?.targets).toEqual(["otel-collector:8889"]);
	});

	it("runs the service container read-only as the same non-root user as on ECS, with ports on localhost only", () => {
		const compose = readYaml<{
			services: Record<string, { user?: string; read_only?: boolean; ports?: ReadonlyArray<string> }>;
		}>("docker-compose.observability.yml");
		const service = compose.services["reference-service"];
		expect(service?.user).toBe("10001:10001");
		expect(service?.read_only).toBe(true);
		A.forEach(Object.values(compose.services), (entry) => {
			A.forEach(entry.ports ?? [], (port) => expect(port.startsWith("127.0.0.1:")).toBe(true));
		});
		const dockerfile = readFileSync(join(ROOT, "service", "Dockerfile"), "utf8");
		expect(dockerfile).toContain("USER 10001:10001");
		expect(dockerfile.match(/^FROM /gm)?.length).toBe(2);
	});
});
