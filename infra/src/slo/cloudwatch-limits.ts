import { SLO_MESSAGE } from "../messages/slo/message";

export const CLOUDWATCH_LIMIT = {
	PERIOD_MULTIPLE_SECONDS: 60,
	ONE_HOUR_SECONDS: 3600,
	SHORT_PERIOD_EVALUATION_SECONDS: 86_400,
	LONG_PERIOD_EVALUATION_SECONDS: 604_800,
} as const;

export const SINGLE_EVALUATION_PERIOD = 1;

export const evaluationLimitSeconds = (periodSeconds: number): number =>
	periodSeconds < CLOUDWATCH_LIMIT.ONE_HOUR_SECONDS
		? CLOUDWATCH_LIMIT.SHORT_PERIOD_EVALUATION_SECONDS
		: CLOUDWATCH_LIMIT.LONG_PERIOD_EVALUATION_SECONDS;

export const cloudWatchWindowIssue = (windowMinutes: number): string | null => {
	const periodSeconds = windowMinutes * 60;
	if (!Number.isInteger(periodSeconds) || periodSeconds % CLOUDWATCH_LIMIT.PERIOD_MULTIPLE_SECONDS !== 0) {
		return SLO_MESSAGE.PERIOD_NOT_MINUTES;
	}
	if (periodSeconds * SINGLE_EVALUATION_PERIOD > evaluationLimitSeconds(periodSeconds)) {
		return SLO_MESSAGE.WINDOW_BEYOND_CLOUDWATCH;
	}
	return null;
};
