import {
	ALERT_SEVERITY,
	CHECK_OUTCOME,
	ENVIRONMENT_NAME,
	PRICE_FILE_STATUS,
	RULE_LEVEL,
	type TEnvironmentFacts,
	type TEnvironmentName,
	type TEnvironmentReport,
	type TPlatformReport,
} from "@cpk/contracts";

const FACTS: TEnvironmentFacts = {
	availabilityZones: ["ap-southeast-3a", "ap-southeast-3b", "ap-southeast-3c"],
	natGateways: 3,
	interfaceEndpoints: ["ecr.api", "ecr.dkr", "secretsmanager", "logs", "monitoring", "xray"],
	gatewayEndpoints: ["s3"],
	interfaceEndpointSubnets: 3,
	databaseEngine: "postgres",
	databaseEngineVersion: "17",
	databaseInstanceClass: "db.m6g.large",
	databaseStorageGiB: 100,
	multiAz: true,
	databaseDeletionProtection: true,
	loadBalancerDeletionProtection: true,
	backupRetentionDays: 35,
	taskCpu: 1024,
	taskMemoryMiB: 2048,
	desiredTasks: 3,
	minTasks: 3,
	maxTasks: 12,
	cpuTargetPercent: 60,
	requestsPerTarget: 400,
	circuitBreakerRollback: true,
	deploymentAlarms: 1,
	wafMode: "block",
	wafRuleGroups: ["AWSManagedRulesCommonRuleSet"],
	guardDuty: true,
	trailLockMode: "COMPLIANCE",
	trailRetentionDays: 365,
	customerManagedKeys: 3,
	cdnPriceClass: "PriceClass_200",
	logRetentionDays: 90,
	recoveryRegion: null,
	recoveryCopyRetentionDays: null,
};

const LABEL: Readonly<Record<TEnvironmentName, string>> = {
	dev: "Development",
	staging: "Staging",
	prod: "Production",
};

export const fixtureEnvironment = (
	name: TEnvironmentName,
	facts: Partial<TEnvironmentFacts> = {},
): TEnvironmentReport => ({
	name,
	label: LABEL[name],
	account: "333333333333",
	region: "ap-southeast-3",
	stacks: [
		{
			name: `cpk-${name}-data`,
			category: "data",
			account: "333333333333",
			region: "ap-southeast-3",
			resourceCount: 9,
			terminationProtection: name === ENVIRONMENT_NAME.PROD,
		},
	],
	resources: [
		{
			stack: `cpk-${name}-data`,
			logicalId: "Database",
			path: "Prod/Data/Database/Resource",
			type: "AWS::RDS::DBInstance",
			category: "data",
			classification: "personal",
			facts: { multiAz: true, engine: "postgres" },
			checks: { pass: 6, acknowledged: 1, warning: 0, fail: 0 },
		},
	],
	policy: {
		totals: { pass: 6, acknowledged: 1, warning: 0, fail: 0 },
		rules: [
			{
				ruleId: "AwsSolutions-RDS3",
				pack: "AwsSolutions",
				level: RULE_LEVEL.ERROR,
				info: "The non-Aurora RDS DB instance does not have multi-AZ support enabled.",
				counts: { pass: 1, acknowledged: 0, warning: 0, fail: 0 },
			},
			{
				ruleId: "AwsSolutions-RDS11",
				pack: "AwsSolutions",
				level: RULE_LEVEL.ERROR,
				info: "The RDS instance uses the default endpoint port.",
				counts: { pass: 0, acknowledged: 1, warning: 0, fail: 0 },
			},
			{
				ruleId: "CPK-ENC2",
				pack: "CPK",
				level: RULE_LEVEL.ERROR,
				info: "Personal data without a customer-managed key.",
				counts: { pass: 5, acknowledged: 0, warning: 0, fail: 0 },
			},
		],
		findings: [
			{
				ruleId: "AwsSolutions-RDS11",
				pack: "AwsSolutions",
				level: RULE_LEVEL.ERROR,
				outcome: CHECK_OUTCOME.ACKNOWLEDGED,
				resourcePath: "Prod/Data/Database/Resource",
				resourceType: "AWS::RDS::DBInstance",
				stack: `cpk-${name}-data`,
				info: "Default port.",
				reason: "A non-default port adds no protection in isolated subnets reachable only from the service",
			},
		],
		schemaValidation: { plugin: "CloudFormation Validate", conclusion: "success", warnings: 0 },
	},
	residency: {
		approvedRegions: [{ region: "ap-southeast-3", basis: "domestic", reference: null }],
		stacks: [{ stack: `cpk-${name}-data`, region: "ap-southeast-3", approved: true }],
		edgeOrigins: [
			{ distribution: "Prod/Edge/Distribution/Resource", origin: "Origin1", classification: "public" },
		],
	},
	facts: { ...FACTS, ...facts },
	slo: {
		availabilityTarget: 0.999,
		periodDays: 30,
		errorBudgetMinutes: 43.2,
		alarms: [
			{
				severity: ALERT_SEVERITY.PAGE,
				longWindowMinutes: 60,
				shortWindowMinutes: 5,
				burnRate: 14.4,
				errorRateThreshold: 0.0144,
				budgetConsumedPercent: 2,
				detectionSecondsAtFullOutage: 51.84,
				longAlarm: "cpk-prod-slo-page-1h",
				shortAlarm: "cpk-prod-slo-page-5m",
				synthesizedThresholds: [0.0144, 0.0144],
			},
		],
		compositeAlarms: [
			{
				name: "cpk-prod-slo-page",
				severity: ALERT_SEVERITY.PAGE,
				rule: "(ALARM(cpk-prod-slo-page-1h) AND ALARM(cpk-prod-slo-page-5m))",
			},
		],
		deploymentGuard: { alarm: "cpk-prod-deploy-guard-5m", threshold: 0.0144, periodSeconds: 300 },
	},
	cost: {
		currency: null,
		priceFileStatus: PRICE_FILE_STATUS.MISSING,
		hoursPerMonth: 730,
		lines: [
			{
				item: "nat-gateway-hour",
				unit: "hour",
				monthlyQuantity: 2190,
				unitPrice: null,
				monthlyCost: null,
				source: "synthesized template",
			},
		],
		monthlyTotal: null,
	},
	diagram: `diagrams/${name}.svg`,
});

export const fixtureReport = (): TPlatformReport => ({
	product: { name: "Cloud Platform Kit", version: "0.1.0" },
	generatedAt: "2026-10-14T01:30:00.000Z",
	toolchain: { awsCdkLib: "2.271.0", cdkNag: "3.0.2", node: "24.19.0" },
	environments: [
		fixtureEnvironment(ENVIRONMENT_NAME.DEV, { multiAz: false, natGateways: 1, wafMode: "count" }),
		fixtureEnvironment(ENVIRONMENT_NAME.STAGING, { multiAz: false, natGateways: 1 }),
		fixtureEnvironment(ENVIRONMENT_NAME.PROD),
	],
});
