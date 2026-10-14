import { REGION_BASIS } from "@cpk/contracts";
import type { TEnvironmentInput } from "../environment-config";
import { AWS_REGION } from "../regions";
import type { TRecovery } from "../schema";

export const RECOVERY_COPY_RETENTION_DAYS = 35;

export const SINGAPORE_RECOVERY: TRecovery = {
	region: AWS_REGION.SINGAPORE,
	copyRetentionDays: RECOVERY_COPY_RETENTION_DAYS,
};

export const withRecovery = (
	profile: TEnvironmentInput,
	recovery: TRecovery,
	transferReference: string | null,
): TEnvironmentInput => ({
	...profile,
	recovery,
	approvedRegions:
		transferReference === null
			? profile.approvedRegions
			: [
					...profile.approvedRegions,
					{ region: recovery.region, basis: REGION_BASIS.TRANSFER_APPROVED, reference: transferReference },
				],
});
