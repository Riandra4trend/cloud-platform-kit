import { ENVIRONMENT_NAME, LOCK_MODE, WAF_MODE } from "@cpk/contracts";
import type { TEnvironmentInput } from "../environment-config";
import { loadBalancerCertificate, SHARED_PROFILE } from "./shared";

const ACCOUNT = "333333333333";

export const PROD_PROFILE: TEnvironmentInput = {
	name: ENVIRONMENT_NAME.PROD,
	account: ACCOUNT,
	region: SHARED_PROFILE.region,
	availabilityZones: [...SHARED_PROFILE.availabilityZones],
	approvedRegions: [...SHARED_PROFILE.approvedRegions],
	tags: SHARED_PROFILE.tags,
	network: { cidr: "10.30.0.0/16", natGateways: 3, interfaceEndpointAzCount: 3, flowLogRetentionDays: 90 },
	data: {
		instanceClass: "m6g",
		instanceSize: "large",
		allocatedStorageGiB: 100,
		maxAllocatedStorageGiB: 500,
		multiAz: true,
		deletionProtection: true,
		backupRetentionDays: 35,
		performanceInsights: true,
	},
	compute: {
		cpu: 1024,
		memoryMiB: 2048,
		desiredCount: 3,
		minCapacity: 3,
		maxCapacity: 12,
		cpuTargetPercent: 60,
		requestsPerTarget: 400,
		imageTag: SHARED_PROFILE.imageTag,
		certificateArn: loadBalancerCertificate(ACCOUNT),
		wafMode: WAF_MODE.BLOCK,
		rateLimitPerFiveMinutes: SHARED_PROFILE.rateLimitPerFiveMinutes,
		collectorImage: SHARED_PROFILE.collectorImage,
		logRetentionDays: 90,
	},
	edge: { ...SHARED_PROFILE.edge, domainNames: [] },
	security: {
		guardDuty: true,
		trailLockMode: LOCK_MODE.COMPLIANCE,
		trailRetentionDays: 365,
		githubRepository: SHARED_PROFILE.githubRepository,
		deployEnvironment: "production",
	},
	observability: {
		availabilityTarget: 0.999,
		sloPeriodDays: SHARED_PROFILE.sloPeriodDays,
		alertEmails: ["platform-alerts@example.com"],
	},
	recovery: null,
};
