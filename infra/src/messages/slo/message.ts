export const SLO_MESSAGE = {
	TARGET_OUT_OF_RANGE: "The availability target must be between 0 and 1, exclusive",
	PERIOD_INVALID: "The SLO period must be a whole number of days",
	BUDGET_SHARE_INVALID: "The share of the error budget an alert spends must be above 0 and at most 1",
	SHORT_WINDOW_NOT_SHORTER: "The short window must be shorter than the long window",
	WINDOW_LONGER_THAN_PERIOD: "An alert window cannot be longer than the SLO period",
	PERIOD_NOT_MINUTES: "CloudWatch alarm periods must be whole minutes",
	WINDOW_BEYOND_CLOUDWATCH: "CloudWatch cannot evaluate a window this long in one alarm",
	BURN_RATE_UNREACHABLE:
		"This burn rate needs an error ratio of 100 percent or more, so the alert could never fire",
} as const;
