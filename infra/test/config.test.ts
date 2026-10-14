import { ENVIRONMENT_NAME, LOCK_MODE, REGION_BASIS } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import type { TEnvironmentInput } from "../src/config/environment-config";
import {
	accountVariable,
	CONFIG_ENV,
	loadEnvironments,
	PROFILES,
	parseEnvironment,
} from "../src/config/load";
import { fargateMemoryOptions } from "../src/config/refinements";
import { AWS_REGION } from "../src/config/regions";
import { CONFIG_MESSAGE } from "../src/messages/config/message";
import { EInfraError, INFRA_ERROR_CODE } from "../src/platform/errors";

const prod = PROFILES.prod;

const issuesOf = (input: TEnvironmentInput): ReadonlyArray<string> => {
	try {
		parseEnvironment(input);
		return [];
	} catch (error) {
		return error instanceof EInfraError ? A.map(error.issues, (issue) => issue.message) : [String(error)];
	}
};

describe("environment profiles", () => {
	it("parses the dev, staging and prod profiles", () => {
		const names = A.map(loadEnvironments({}), (config) => config.name);
		expect(names).toEqual([ENVIRONMENT_NAME.DEV, ENVIRONMENT_NAME.STAGING, ENVIRONMENT_NAME.PROD]);
	});

	it("pins every profile to Asia Pacific (Jakarta)", () => {
		const outside = { ...prod, region: AWS_REGION.SINGAPORE } as unknown as TEnvironmentInput;
		expect(issuesOf(outside).length).toBeGreaterThan(0);
		expect(A.every(loadEnvironments({}), (config) => config.region === AWS_REGION.JAKARTA)).toBe(true);
	});

	it("refuses a production database without Multi-AZ or deletion protection", () => {
		const unsafe = { ...prod, data: { ...prod.data, multiAz: false, deletionProtection: false } };
		expect(issuesOf(unsafe)).toEqual(
			expect.arrayContaining([CONFIG_MESSAGE.PROD_MULTI_AZ, CONFIG_MESSAGE.PROD_DELETION_PROTECTION]),
		);
	});

	it("refuses production with a single NAT gateway, one task or a governance-mode audit lock", () => {
		const fragile = {
			...prod,
			network: { ...prod.network, natGateways: 1 },
			compute: { ...prod.compute, minCapacity: 1, desiredCount: 1 },
			security: { ...prod.security, trailLockMode: LOCK_MODE.GOVERNANCE },
		};
		expect(issuesOf(fragile)).toEqual(
			expect.arrayContaining([
				CONFIG_MESSAGE.PROD_NAT_PER_AZ,
				CONFIG_MESSAGE.PROD_MIN_TASKS,
				CONFIG_MESSAGE.PROD_TRAIL_COMPLIANCE,
			]),
		);
	});

	it("allows a region outside Indonesia only with the reference of a recorded transfer decision", () => {
		const withoutReference = {
			...prod,
			approvedRegions: [
				...prod.approvedRegions,
				{ region: AWS_REGION.SINGAPORE, basis: REGION_BASIS.TRANSFER_APPROVED, reference: null },
			],
		};
		expect(issuesOf(withoutReference)).toContain(CONFIG_MESSAGE.TRANSFER_WITHOUT_REFERENCE);
		const mislabelled = {
			...prod,
			approvedRegions: [
				...prod.approvedRegions,
				{ region: AWS_REGION.SINGAPORE, basis: REGION_BASIS.DOMESTIC, reference: null },
			],
		};
		expect(issuesOf(mislabelled)).toContain(CONFIG_MESSAGE.DOMESTIC_OUTSIDE_INDONESIA);
		const recorded = {
			...prod,
			approvedRegions: [
				...prod.approvedRegions,
				{
					region: AWS_REGION.SINGAPORE,
					basis: REGION_BASIS.TRANSFER_APPROVED,
					reference: "DPIA-2026-07 section 7",
				},
			],
		};
		expect(issuesOf(recorded)).toEqual([]);
	});

	it("checks Fargate sizes, capacity order, zones and certificate regions", () => {
		expect(fargateMemoryOptions(256)).toEqual([512, 1024, 2048]);
		expect(fargateMemoryOptions(1024)).toContain(8192);
		const broken = {
			...prod,
			availabilityZones: ["ap-southeast-3a", "ap-southeast-3a", "ap-southeast-1a"],
			compute: {
				...prod.compute,
				memoryMiB: 1536,
				maxCapacity: 2,
				certificateArn: "arn:aws:acm:us-east-1:333333333333:certificate/00000000-0000-0000-0000-000000000000",
			},
		};
		expect(issuesOf(broken)).toEqual(
			expect.arrayContaining([
				CONFIG_MESSAGE.AZ_OUTSIDE_REGION,
				CONFIG_MESSAGE.AZ_DUPLICATE,
				CONFIG_MESSAGE.FARGATE_MEMORY,
				CONFIG_MESSAGE.CAPACITY_ORDER,
				CONFIG_MESSAGE.LOAD_BALANCER_CERTIFICATE_REGION,
			]),
		);
	});

	it("selects stages and applies account and image overrides from the environment", () => {
		const configs = loadEnvironments({
			[CONFIG_ENV.STAGES]: "prod",
			[accountVariable(ENVIRONMENT_NAME.PROD)]: "444444444444",
			[CONFIG_ENV.IMAGE_TAG]: "sha-3f2a9c1",
		});
		expect(configs).toHaveLength(1);
		expect(configs[0]?.account).toBe("444444444444");
		expect(configs[0]?.compute.imageTag).toBe("sha-3f2a9c1");
		expect(() => loadEnvironments({ [CONFIG_ENV.STAGES]: "qa" })).toThrow(EInfraError);
		try {
			loadEnvironments({ [CONFIG_ENV.STAGES]: "qa" });
		} catch (error) {
			expect((error as EInfraError).code).toBe(INFRA_ERROR_CODE.UNKNOWN_ENVIRONMENT);
		}
	});
});
