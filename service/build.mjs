import { rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const serviceDirectory = dirname(fileURLToPath(import.meta.url));
const outdir = join(serviceDirectory, "dist");

rmSync(outdir, { recursive: true, force: true });

await build({
	entryPoints: {
		server: join(serviceDirectory, "src", "server.ts"),
		healthcheck: join(serviceDirectory, "src", "healthcheck.ts"),
	},
	outdir,
	bundle: true,
	platform: "node",
	format: "esm",
	target: "node24",
	sourcemap: true,
	outExtension: { ".js": ".mjs" },
	banner: {
		js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
	},
	logLevel: "warning",
});
