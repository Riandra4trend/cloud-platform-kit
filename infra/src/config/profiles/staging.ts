import { ENVIRONMENT_NAME, LOCK_MODE, WAF_MODE } from "@cpk/contracts";
import type { TEnvironmentInput } from "../environment-config";
import { loadBalancerCertificate, SHARED_PROFILE } from "./shared";

const ACCOUNT = "222222222222";

export const STAGING_PROFILE: TEnvironmentInput = {
	name: ENVIRONMENT_NAME.STAGING,
	account: ACCOUNT,
	region: SHARED_PROFILE.region,
	availabilityZones: [...SHARED_PROFILE.availabilityZones],
	approvedRegions: [...SHARED_PROFILE.approvedRegions],
	tags: SHARED_PROFILE.tags,
	network: { cidr: "10.20.0.0/16", natGateways: 1, interfaceEndpointAzCount: 2, flowLogRetentionDays: 30 },
	data: {
		instanceClass: "t4g",
		instanceSize: "small",
		allocatedStorageGiB: 20,
		maxAllocatedStorageGiB: 100,
		multiAz: false,
		deletionProtection: false,
		backupRetentionDays: 7,
		performanceInsights: false,
	},
	compute: {
		cpu: 512,
		memoryMiB: 1024,
		desiredCount: 2,
		minCapacity: 2,
		maxCapacity: 4,
		cpuTargetPercent: 65,
		requestsPerTarget: 500,
		imageTag: SHARED_PROFILE.imageTag,
		certificateArn: loadBalancerCertificate(ACCOUNT),
		wafMode: WAF_MODE.BLOCK,
		rateLimitPerFiveMinutes: SHARED_PROFILE.rateLimitPerFiveMinutes,
		collectorImage: SHARED_PROFILE.collectorImage,
		logRetentionDays: 30,
	},
	edge: { ...SHARED_PROFILE.edge, domainNames: [] },
	security: {
		guardDuty: true,
		trailLockMode: LOCK_MODE.GOVERNANCE,
		trailRetentionDays: 90,
		githubRepository: SHARED_PROFILE.githubRepository,
		deployEnvironment: "staging",
	},
	observability: { availabilityTarget: 0.995, sloPeriodDays: SHARED_PROFILE.sloPeriodDays, alertEmails: [] },
	recovery: null,
};
