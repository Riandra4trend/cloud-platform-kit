import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		projects: [
			{
				test: {
					name: "infra",
					environment: "node",
					include: ["infra/test/**/*.test.ts"],
					globalSetup: ["infra/test/support/global-setup.ts"],
					testTimeout: 180_000,
					hookTimeout: 300_000,
				},
			},
			{
				test: {
					name: "packages",
					environment: "node",
					include: [
						"blueprint/src/**/*.test.ts",
						"contracts/src/**/*.test.ts",
						"service/test/**/*.test.ts",
						"ci/test/**/*.test.ts",
					],
					testTimeout: 30_000,
				},
			},
			"./scorecard/vite.config.ts",
		],
	},
});
