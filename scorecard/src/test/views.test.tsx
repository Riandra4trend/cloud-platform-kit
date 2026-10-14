import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CostView } from "../features/cost/CostView";
import { EnvironmentsView } from "../features/environments/EnvironmentsView";
import { OverviewView } from "../features/overview/OverviewView";
import { PolicyView } from "../features/policy/PolicyView";
import { SloView } from "../features/slo/SloView";
import { fixtureEnvironment, fixtureReport } from "./fixture-report";

afterEach(cleanup);

describe("scorecard views", () => {
	it("summarizes checks, residency and the SLO on the overview", () => {
		render(<OverviewView environment={fixtureEnvironment("prod")} onShowPolicy={() => undefined} />);
		expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Platform overview: Production");
		expect(screen.getByText("99.9%")).toBeTruthy();
		expect(screen.getAllByText("1/1").length).toBeGreaterThan(0);
		expect(screen.getByText("Database Multi-AZ")).toBeTruthy();
		expect(screen.getByText(/non-default port adds no protection/)).toBeTruthy();
	});

	it("filters policy rules and offers a way out of an empty result", () => {
		render(<PolicyView environment={fixtureEnvironment("prod")} />);
		expect(screen.getByText("AwsSolutions-RDS3")).toBeTruthy();
		fireEvent.change(screen.getByRole("searchbox"), { target: { value: "nothing-matches-this" } });
		expect(screen.getByText("Nothing matches these filters")).toBeTruthy();
		fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
		expect(screen.getByText("AwsSolutions-RDS3")).toBeTruthy();
		fireEvent.click(screen.getByRole("radio", { name: "CPK" }));
		expect(screen.queryByText("AwsSolutions-RDS3")).toBeNull();
		expect(screen.getByText("CPK-ENC2")).toBeTruthy();
	});

	it("marks the settings that differ between environments", () => {
		render(<EnvironmentsView report={fixtureReport()} />);
		const natRow = screen.getByText("NAT gateways").closest("tr");
		const zonesRow = screen.getByText("Availability zones").closest("tr");
		expect(natRow?.textContent).toContain("≠ differs");
		expect(zonesRow?.textContent).not.toContain("≠ differs");
	});

	it("shows planned and synthesized burn-rate thresholds", () => {
		render(<SloView environment={fixtureEnvironment("prod")} />);
		expect(screen.getAllByText("1.44%").length).toBeGreaterThan(0);
		expect(screen.getByText("52 s")).toBeTruthy();
		expect(screen.getByText(/matches the plan/)).toBeTruthy();
	});

	it("explains that no price is shown until the owner fills the price file", () => {
		render(<CostView environment={fixtureEnvironment("prod")} />);
		expect(screen.getByText("Prices are not filled in yet")).toBeTruthy();
		expect(screen.getByText("2,190")).toBeTruthy();
		expect(screen.getAllByText("-").length).toBeGreaterThanOrEqual(3);
	});
});
