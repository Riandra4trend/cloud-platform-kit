import { DATA_CLASSIFICATION } from "@cpk/contracts";
import { Duration, RemovalPolicy, Size, type Stack } from "aws-cdk-lib";
import type { IRepository } from "aws-cdk-lib/aws-ecr";
import {
	AwsLogDriverMode,
	type ContainerDefinition,
	ContainerDependencyCondition,
	ContainerImage,
	CpuArchitecture,
	Secret as EcsSecret,
	FargateTaskDefinition,
	LogDrivers,
	OperatingSystemFamily,
	Protocol,
} from "aws-cdk-lib/aws-ecs";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import type { IKey } from "aws-cdk-lib/aws-kms";
import { LogGroup } from "aws-cdk-lib/aws-logs";
import type { ISecret } from "aws-cdk-lib/aws-secretsmanager";
import {
	COLLECTOR_HTTP_PORT,
	CONTAINER_PORT,
	DATABASE_NAME,
	isProduction,
	resourcePrefix,
	SERVICE_NAME,
} from "../../app/naming";
import { classify } from "../../app/tags";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { ACKNOWLEDGMENT } from "../../messages/policy/acknowledgments";
import { acknowledge } from "../../policy/acknowledge";
import { retentionDays } from "../shared/retention";
import { collectorConfigYaml } from "./collector-config";

export type TTaskDependencies = {
	repository: IRepository;
	logGroup: LogGroup;
	databaseSecret: ISecret;
	dataKey: IKey;
	opsKey: IKey;
};

export type TServiceTask = {
	task: FargateTaskDefinition;
	app: ContainerDefinition;
	collector: ContainerDefinition;
	metricsLogGroup: LogGroup;
};

export const CONTAINER = { APP: "app", COLLECTOR: "otel-collector" } as const;
export const RUN_AS_USER = "10001:10001";
export const METRIC_NAMESPACE = "CloudPlatformKit/ReferenceService";
const LOG_BUFFER = Size.mebibytes(25);
const STOP_TIMEOUT = Duration.seconds(30);
const COLLECTOR_MEMORY_MIB = 128;
const APP_LOG_LEVEL = "info";
const SECRET_FIELD = { HOST: "host", PORT: "port", USERNAME: "username", PASSWORD: "password" } as const;
const ALL = "*";
export const HEALTH_COMMAND = ["CMD", "node", "dist/healthcheck.mjs"] as const;

const awsLogs = (logGroup: LogGroup, streamPrefix: string): ReturnType<typeof LogDrivers.awsLogs> =>
	LogDrivers.awsLogs({
		logGroup,
		streamPrefix,
		mode: AwsLogDriverMode.NON_BLOCKING,
		maxBufferSize: LOG_BUFFER,
	});

export const createServiceTask = (
	stack: Stack,
	config: TEnvironmentConfig,
	deps: TTaskDependencies,
): TServiceTask => {
	const prefix = resourcePrefix(config);
	const metricsLogGroupName = `/${prefix}/${SERVICE_NAME}/metrics`;
	const metricsLogGroup = new LogGroup(stack, "ServiceMetrics", {
		logGroupName: metricsLogGroupName,
		retention: retentionDays(config.compute.logRetentionDays),
		encryptionKey: deps.opsKey,
		removalPolicy: isProduction(config) ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
	});
	classify(metricsLogGroup, DATA_CLASSIFICATION.INTERNAL);
	const task = new FargateTaskDefinition(stack, "TaskDefinition", {
		family: `${prefix}-${SERVICE_NAME}`,
		cpu: config.compute.cpu,
		memoryLimitMiB: config.compute.memoryMiB,
		runtimePlatform: {
			cpuArchitecture: CpuArchitecture.X86_64,
			operatingSystemFamily: OperatingSystemFamily.LINUX,
		},
	});
	const collector = task.addContainer("Collector", {
		containerName: CONTAINER.COLLECTOR,
		image: ContainerImage.fromRegistry(config.compute.collectorImage),
		essential: false,
		memoryReservationMiB: COLLECTOR_MEMORY_MIB,
		environment: {
			AOT_CONFIG_CONTENT: collectorConfigYaml({
				region: config.region,
				environment: config.name,
				metricNamespace: METRIC_NAMESPACE,
				metricLogGroup: metricsLogGroupName,
			}),
		},
		logging: awsLogs(deps.logGroup, CONTAINER.COLLECTOR),
	});
	const app = task.addContainer("App", {
		containerName: CONTAINER.APP,
		image: ContainerImage.fromEcrRepository(deps.repository, config.compute.imageTag),
		portMappings: [{ containerPort: CONTAINER_PORT, protocol: Protocol.TCP }],
		user: RUN_AS_USER,
		readonlyRootFilesystem: true,
		stopTimeout: STOP_TIMEOUT,
		environment: {
			APP_ENV: config.name,
			LOG_LEVEL: APP_LOG_LEVEL,
			PORT: String(CONTAINER_PORT),
			DB_NAME: DATABASE_NAME,
			OTEL_SERVICE_NAME: SERVICE_NAME,
			OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${COLLECTOR_HTTP_PORT}`,
		},
		secrets: {
			DB_HOST: EcsSecret.fromSecretsManager(deps.databaseSecret, SECRET_FIELD.HOST),
			DB_PORT: EcsSecret.fromSecretsManager(deps.databaseSecret, SECRET_FIELD.PORT),
			DB_USER: EcsSecret.fromSecretsManager(deps.databaseSecret, SECRET_FIELD.USERNAME),
			DB_PASSWORD: EcsSecret.fromSecretsManager(deps.databaseSecret, SECRET_FIELD.PASSWORD),
		},
		logging: awsLogs(deps.logGroup, CONTAINER.APP),
		healthCheck: {
			command: [...HEALTH_COMMAND],
			interval: Duration.seconds(15),
			timeout: Duration.seconds(5),
			retries: 3,
			startPeriod: Duration.seconds(20),
		},
	});
	app.addContainerDependencies({ container: collector, condition: ContainerDependencyCondition.START });
	task.addToTaskRolePolicy(
		new PolicyStatement({
			sid: "WriteTracesToXRay",
			actions: [
				"xray:PutTraceSegments",
				"xray:PutTelemetryRecords",
				"xray:GetSamplingRules",
				"xray:GetSamplingTargets",
			],
			resources: [ALL],
		}),
	);
	metricsLogGroup.grantWrite(task.taskRole);
	const executionRole = task.obtainExecutionRole();
	executionRole.addToPrincipalPolicy(
		new PolicyStatement({
			sid: "DecryptTheDatabaseSecretThroughSecretsManager",
			actions: ["kms:Decrypt"],
			resources: [deps.dataKey.keyArn],
			conditions: { StringEquals: { "kms:ViaService": `secretsmanager.${stack.region}.amazonaws.com` } },
		}),
	);
	acknowledge(task.taskRole, ACKNOWLEDGMENT.XRAY_SUBMISSION);
	acknowledge(executionRole, ACKNOWLEDGMENT.REGISTRY_LOGIN);
	acknowledge(task, ACKNOWLEDGMENT.TASK_SETTINGS_IN_ENVIRONMENT);
	return { task, app, collector, metricsLogGroup };
};
