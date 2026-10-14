import { A } from "@mobily/ts-belt";
import { RemovalPolicy } from "aws-cdk-lib";
import { Match } from "aws-cdk-lib/assertions";
import { Bucket } from "aws-cdk-lib/aws-s3";
import { describe, expect, it } from "vitest";
import { resourcesOfType, template } from "./support/assembly";
import { checkedApp, stackIn, synthesisError } from "./support/test-app";

const DELETION_PROTECTION = { Key: "deletion_protection.enabled", Value: "true" };

describe("Multi-AZ only in production", () => {
	it("runs the production database Multi-AZ", () => {
		template("prod", "data").hasResourceProperties("AWS::RDS::DBInstance", { MultiAZ: true });
	});

	it("runs development and staging databases in a single zone", () => {
		A.forEach(["dev", "staging"] as const, (environment) => {
			template(environment, "data").hasResourceProperties("AWS::RDS::DBInstance", { MultiAZ: false });
		});
	});

	it("keeps 35 days of automated backups in production and 7 elsewhere", () => {
		template("prod", "data").hasResourceProperties("AWS::RDS::DBInstance", { BackupRetentionPeriod: 35 });
		template("dev", "data").hasResourceProperties("AWS::RDS::DBInstance", { BackupRetentionPeriod: 7 });
	});
});

describe("deletion protection in production", () => {
	it("protects the production database and retains it with its stack", () => {
		template("prod", "data").hasResource("AWS::RDS::DBInstance", {
			Properties: Match.objectLike({ DeletionProtection: true }),
			DeletionPolicy: "Retain",
			UpdateReplacePolicy: "Retain",
		});
	});

	it("snapshots non-production databases on delete instead of protecting them", () => {
		template("dev", "data").hasResource("AWS::RDS::DBInstance", {
			Properties: Match.objectLike({ DeletionProtection: false }),
			DeletionPolicy: "Snapshot",
		});
	});

	it("protects the production load balancer only", () => {
		template("prod", "compute").hasResourceProperties("AWS::ElasticLoadBalancingV2::LoadBalancer", {
			LoadBalancerAttributes: Match.arrayWith([DELETION_PROTECTION]),
		});
		const devBalancer = A.head(
			resourcesOfType("dev", "compute", "AWS::ElasticLoadBalancingV2::LoadBalancer"),
		);
		expect(JSON.stringify(devBalancer)).not.toContain('"Key":"deletion_protection.enabled","Value":"true"');
	});

	it("fails synthesis for a production bucket that would be deleted with its stack (CPK-DEL1)", () => {
		const { app } = checkedApp(true);
		new Bucket(stackIn(app, "Records"), "Records", { removalPolicy: RemovalPolicy.DESTROY });
		expect(synthesisError(app)).toContain("CPK-DEL1");
		const { app: devApp } = checkedApp(false);
		new Bucket(stackIn(devApp, "Records"), "Records", { removalPolicy: RemovalPolicy.DESTROY });
		expect(synthesisError(devApp)).not.toContain("CPK-DEL1");
	});
});
