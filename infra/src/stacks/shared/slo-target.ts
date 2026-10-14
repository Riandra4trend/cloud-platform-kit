import type { TEnvironmentConfig } from "../../config/environment-config";
import type { TSloTarget } from "../../slo/burn-rate";

export const sloTarget = (config: TEnvironmentConfig): TSloTarget => ({
	availability: config.observability.availabilityTarget,
	periodDays: config.observability.sloPeriodDays,
});
