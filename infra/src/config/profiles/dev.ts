import { ENVIRONMENT_NAME, LOCK_MODE, WAF_MODE } from "@cpk/contracts";
import type { TEnvironmentInput } from "../environment-config";
import { loadBalancerCertificate, SHARED_PROFILE } from "./shared";

const ACCOUNT = "111111111111";

export const DEV_PROFILE: TEnvironmentInput = {
	name: ENVIRONMENT_NAME.DEV,
	account: ACCOUNT,
	region: SHARED_PROFILE.region,
	availabilityZones: [...SHARED_PROFILE.availabilityZones],
	approvedRegions: [...SHARED_PROFILE.approvedRegions],
	tags: SHARED_PROFILE.tags,
	network: { cidr: "10.10.0.0/16", natGateways: 1, interfaceEndpointAzCount: 1, flowLogRetentionDays: 14 },
	data: {
		instanceClass: "t4g",
		instanceSize: "micro",
		allocatedStorageGiB: 20,
		maxAllocatedStorageGiB: 50,
		multiAz: false,
		deletionProtection: false,
		backupRetentionDays: 7,
		performanceInsights: false,
	},
	compute: {
		cpu: 256,
		memoryMiB: 512,
		desiredCount: 1,
		minCapacity: 1,
		maxCapacity: 2,
		cpuTargetPercent: 70,
		requestsPerTarget: 500,
		imageTag: SHARED_PROFILE.imageTag,
		certificateArn: loadBalancerCertificate(ACCOUNT),
		wafMode: WAF_MODE.COUNT,
		rateLimitPerFiveMinutes: SHARED_PROFILE.rateLimitPerFiveMinutes,
		collectorImage: SHARED_PROFILE.collectorImage,
		logRetentionDays: 14,
	},
	edge: { ...SHARED_PROFILE.edge, domainNames: [] },
	security: {
		guardDuty: false,
		trailLockMode: LOCK_MODE.GOVERNANCE,
		trailRetentionDays: 30,
		githubRepository: SHARED_PROFILE.githubRepository,
		deployEnvironment: "dev",
	},
	observability: { availabilityTarget: 0.99, sloPeriodDays: SHARED_PROFILE.sloPeriodDays, alertEmails: [] },
	recovery: null,
};
