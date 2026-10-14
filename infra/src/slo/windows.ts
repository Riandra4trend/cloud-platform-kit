import { match } from "ts-pattern";
import { MINUTES_PER_DAY } from "./burn-rate";

const MINUTES_PER_HOUR = 60;

const UNIT = { DAY: "d", HOUR: "h", MINUTE: "m" } as const;

export const windowLabel = (minutes: number): string =>
	match(minutes)
		.when(
			(value) => value % MINUTES_PER_DAY === 0,
			(value) => `${value / MINUTES_PER_DAY}${UNIT.DAY}`,
		)
		.when(
			(value) => value % MINUTES_PER_HOUR === 0,
			(value) => `${value / MINUTES_PER_HOUR}${UNIT.HOUR}`,
		)
		.otherwise((value) => `${value}${UNIT.MINUTE}`);
