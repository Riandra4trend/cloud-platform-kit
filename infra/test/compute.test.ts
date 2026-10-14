import { A } from "@mobily/ts-belt";
import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { COLLECTOR_COMPONENT, PERSONAL_ATTRIBUTES } from "../src/stacks/compute/collector-config";
import { CONTAINER, RUN_AS_USER } from "../src/stacks/compute/task-definition";
import { rawTemplate, resourcesOfType, stackArtifact, template } from "./support/assembly";

type TContainer = {
	Name: string;
	User?: string;
	ReadonlyRootFilesystem?: boolean;
	Environment?: ReadonlyArray<{ Name: string; Value: string }>;
	Secrets?: ReadonlyArray<{ Name: string; ValueFrom: unknown }>;
};

const containers = (): ReadonlyArray<TContainer> =>
	(A.head(resourcesOfType("prod", "compute", "AWS::ECS::TaskDefinition"))?.ContainerDefinitions ??
		[]) as ReadonlyArray<TContainer>;

const container = (name: string): TContainer | undefined =>
	A.find(containers(), (item) => item.Name === name) ?? undefined;

describe("compute: Fargate behind the load balancer", () => {
	it("rolls a failed deployment back through the circuit breaker and the SLO deployment alarm", () => {
		const compute = template("prod", "compute");
		const guard = compute.findResources("AWS::CloudWatch::Alarm", {
			Properties: { AlarmName: "cpk-prod-deploy-guard-5m" },
		});
		const [guardId] = Object.keys(guard);
		compute.hasResourceProperties("AWS::ECS::Service", {
			DeploymentConfiguration: Match.objectLike({
				DeploymentCircuitBreaker: { Enable: true, Rollback: true },
				Alarms: { AlarmNames: [{ Ref: guardId }], Enable: true, Rollback: true },
				MinimumHealthyPercent: 100,
			}),
			LaunchType: "FARGATE",
		});
	});

	it("scales on CPU and on requests per target, between the profile's bounds", () => {
		const compute = template("prod", "compute");
		compute.hasResourceProperties("AWS::ApplicationAutoScaling::ScalableTarget", {
			MinCapacity: 3,
			MaxCapacity: 12,
		});
		compute.hasResourceProperties("AWS::ApplicationAutoScaling::ScalingPolicy", {
			TargetTrackingScalingPolicyConfiguration: Match.objectLike({
				PredefinedMetricSpecification: { PredefinedMetricType: "ECSServiceAverageCPUUtilization" },
				TargetValue: 60,
			}),
		});
		compute.hasResourceProperties("AWS::ApplicationAutoScaling::ScalingPolicy", {
			TargetTrackingScalingPolicyConfiguration: Match.objectLike({
				PredefinedMetricSpecification: Match.objectLike({ PredefinedMetricType: "ALBRequestCountPerTarget" }),
				TargetValue: 400,
			}),
		});
	});

	it("runs the application as a non-root user on a read-only root filesystem", () => {
		const app = container(CONTAINER.APP);
		expect(app?.User).toBe(RUN_AS_USER);
		expect(app?.ReadonlyRootFilesystem).toBe(true);
	});

	it("injects database credentials as secrets and keeps plain settings free of them", () => {
		const app = container(CONTAINER.APP);
		expect([...A.map(app?.Secrets ?? [], (secret) => secret.Name)].sort()).toEqual([
			"DB_HOST",
			"DB_PASSWORD",
			"DB_PORT",
			"DB_USER",
		]);
		const plain = JSON.stringify(app?.Environment ?? []);
		expect(plain).not.toMatch(/PASSWORD|SECRET|TOKEN/);
	});

	it("lets the execution role decrypt the secret's key only through Secrets Manager", () => {
		template("prod", "compute").hasResourceProperties("AWS::IAM::Policy", {
			PolicyDocument: {
				Statement: Match.arrayWith([
					Match.objectLike({
						Action: "kms:Decrypt",
						Condition: { StringEquals: { "kms:ViaService": "secretsmanager.ap-southeast-3.amazonaws.com" } },
					}),
				]),
			},
		});
	});

	it("drops personal attributes in the collector before traces and metrics leave the task", () => {
		const collector = container(CONTAINER.COLLECTOR);
		const content = A.find(
			collector?.Environment ?? [],
			(variable) => variable.Name === "AOT_CONFIG_CONTENT",
		);
		const config = parse(content?.Value ?? "") as {
			processors: Record<string, { actions?: ReadonlyArray<{ key: string; action: string }> }>;
			service: { pipelines: Record<string, { processors: ReadonlyArray<string> }> };
			receivers: { otlp: { protocols: { http: { endpoint: string } } } };
		};
		const deleted = A.map(
			config.processors[COLLECTOR_COMPONENT.DROP_PERSONAL]?.actions ?? [],
			(action) => action.key,
		);
		expect(deleted).toEqual([...PERSONAL_ATTRIBUTES]);
		A.forEach(["traces", "metrics"], (pipeline) => {
			expect(config.service.pipelines[pipeline]?.processors).toContain(COLLECTOR_COMPONENT.DROP_PERSONAL);
		});
		expect(config.receivers.otlp.protocols.http.endpoint.startsWith("127.0.0.1:")).toBe(true);
	});

	it("keeps an immutable, scanned image registry and Container Insights on the cluster", () => {
		template("prod", "security").hasResourceProperties("AWS::ECR::Repository", {
			ImageScanningConfiguration: { ScanOnPush: true },
			ImageTagMutability: "IMMUTABLE",
		});
		template("prod", "compute").resourceCountIs("AWS::ECR::Repository", 0);
		template("prod", "compute").hasResourceProperties("AWS::ECS::Cluster", {
			ClusterSettings: [{ Name: "containerInsights", Value: "enhanced" }],
		});
	});

	it("accepts the service port only from the load balancer and the database port only from the service", () => {
		const ingress = resourcesOfType("prod", "compute", "AWS::EC2::SecurityGroupIngress");
		expect(A.length(ingress)).toBe(2);
		A.forEach(ingress, (rule) => {
			expect(rule.SourceSecurityGroupId).toBeDefined();
			expect(rule.CidrIp).toBeUndefined();
		});
		expect(A.some(ingress, (rule) => rule.FromPort === 8080)).toBe(true);
	});

	it("deploys after the data stack, so the secret already carries the database host when tasks start", () => {
		expect(A.map(stackArtifact("prod", "compute").dependencies, (artifact) => artifact.id)).toContain(
			stackArtifact("prod", "data").id,
		);
		expect(JSON.stringify(rawTemplate("prod", "data"))).not.toContain("cpk-prod-compute:");
	});
});
