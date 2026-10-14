import { join } from "node:path";
import { expect, test } from "@playwright/test";

const OUTPUT = join(import.meta.dirname, "..", "..", "docs", "screenshots");

const SHOTS = [
	{ file: "01-platform-scorecard.png", hash: "#/prod/overview" },
	{ file: "02-architecture-diagram.png", hash: "#/prod/architecture" },
	{ file: "03-policy-checks.png", hash: "#/prod/policy" },
	{ file: "04-slo-burn-rate-alarms.png", hash: "#/prod/slo" },
	{ file: "05-environment-comparison.png", hash: "#/prod/environments" },
] as const;

for (const shot of SHOTS) {
	test(`captures ${shot.file}`, async ({ page }) => {
		await page.goto(`/${shot.hash}`);
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		await page.waitForLoadState("networkidle");
		await page.evaluate(async () => {
			await document.fonts.ready;
			await Promise.all(
				Array.from(document.images).map((image) =>
					image.complete
						? Promise.resolve()
						: new Promise((resolve) => image.addEventListener("load", resolve)),
				),
			);
		});
		await page.screenshot({ path: join(OUTPUT, shot.file) });
	});
}
