import { expect, test } from "@playwright/test";

const VIEWS = ["overview", "architecture", "policy", "resources", "slo", "environments", "cost"] as const;
const ENVIRONMENTS = ["dev", "staging", "prod"] as const;
const PHONE = { width: 390, height: 844 } as const;

test("renders every view of every environment without console errors", async ({ page }) => {
	const errors: Array<string> = [];
	page.on("console", (message) => {
		if (message.type() === "error") {
			errors.push(message.text());
		}
	});
	page.on("pageerror", (error) => errors.push(error.message));
	for (const environment of ENVIRONMENTS) {
		for (const view of VIEWS) {
			await page.goto(`/#/${environment}/${view}`);
			await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		}
	}
	expect(errors).toEqual([]);
});

test("keeps every view inside a 390 px phone screen without horizontal page scroll", async ({ page }) => {
	await page.setViewportSize(PHONE);
	for (const view of VIEWS) {
		await page.goto(`/#/prod/${view}`);
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
		expect(overflow, view).toBeLessThanOrEqual(0);
	}
});

test("filters policy checks and shows the empty state with a way back", async ({ page }) => {
	await page.goto("/#/prod/policy");
	await page.getByRole("searchbox").fill("no-such-rule-anywhere");
	await expect(page.getByText("Nothing matches these filters")).toBeVisible();
	await page.getByRole("button", { name: "Clear filters" }).click();
	await expect(page.getByText("AwsSolutions-IAM5", { exact: false }).first()).toBeVisible();
});

test("switches environment from the top bar and keeps the section", async ({ page }) => {
	await page.goto("/#/prod/overview");
	await page.getByRole("radio", { name: "Dev" }).click();
	await expect(page).toHaveURL(/#\/dev\/overview$/);
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Development");
});
