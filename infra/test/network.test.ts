import { A } from "@mobily/ts-belt";
import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { report, resourcesOfType, template } from "./support/assembly";

const NAT_GATEWAYS = { dev: 1, staging: 1, prod: 3 } as const;
const INTERFACE_SERVICES = ["ecr.api", "ecr.dkr", "secretsmanager", "logs", "monitoring", "xray"];

describe("network", () => {
	it("spreads public, private and isolated subnets over three zones", () => {
		template("prod", "network").resourceCountIs("AWS::EC2::Subnet", 9);
	});

	it("runs one NAT gateway per zone in production and one in the other environments", () => {
		A.forEach(["dev", "staging", "prod"] as const, (environment) => {
			template(environment, "network").resourceCountIs("AWS::EC2::NatGateway", NAT_GATEWAYS[environment]);
		});
	});

	it("keeps S3, ECR, Secrets Manager and CloudWatch traffic on VPC endpoints", () => {
		const facts = A.find(report().environments, (environment) => environment.name === "prod")?.facts;
		expect([...(facts?.interfaceEndpoints ?? [])].sort()).toEqual([...INTERFACE_SERVICES].sort());
		expect(facts?.gatewayEndpoints).toEqual(["s3"]);
		A.forEach(resourcesOfType("prod", "network", "AWS::EC2::VPCEndpoint"), (endpoint) => {
			expect(["Interface", "Gateway"]).toContain(endpoint.VpcEndpointType);
		});
	});

	it("places interface endpoints in as many zones as the profile pays for", () => {
		const subnetsPerEndpoint = (environment: "dev" | "prod"): number =>
			A.find(report().environments, (entry) => entry.name === environment)?.facts.interfaceEndpointSubnets ??
			0;
		expect(subnetsPerEndpoint("dev")).toBe(1);
		expect(subnetsPerEndpoint("prod")).toBe(3);
	});

	it("records all VPC flow logs to an encrypted log group and closes the default security group", () => {
		const network = template("prod", "network");
		network.hasResourceProperties("AWS::EC2::FlowLog", {
			TrafficType: "ALL",
			LogDestinationType: "cloud-watch-logs",
		});
		network.hasResourceProperties("AWS::Logs::LogGroup", { KmsKeyId: Match.anyValue(), RetentionInDays: 90 });
		network.resourceCountIs("Custom::VpcRestrictDefaultSG", 1);
	});

	it("lets only the VPC reach the endpoints over HTTPS", () => {
		template("prod", "network").hasResourceProperties("AWS::EC2::SecurityGroup", {
			SecurityGroupIngress: [Match.objectLike({ CidrIp: "10.30.0.0/16", FromPort: 443, ToPort: 443 })],
		});
	});
});
