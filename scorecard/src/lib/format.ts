import { A } from "@mobily/ts-belt";
import { match } from "ts-pattern";

const LOCALE = "en-GB";
const JAKARTA = "Asia/Jakarta";
const WIB = "WIB";
export const UNIT = { DAY: "d", HOUR: "h", MINUTE: "min", SECOND: "s", PERCENT: "%", TIMES: "×" } as const;
const ELLIPSIS = "…";
const PATH_SEPARATOR = "/";
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;
const SECONDS_PER_MINUTE = 60;
const PERCENT = 100;

const numberFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat(LOCALE, {
	timeZone: JAKARTA,
	day: "numeric",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	hour12: false,
});

export const formatNumber = (value: number): string => numberFormat.format(value);

export const formatPercent = (ratio: number, digits = 2): string =>
	`${Number((ratio * PERCENT).toFixed(digits)).toString()}${UNIT.PERCENT}`;

export const formatTarget = (ratio: number): string =>
	`${Number((ratio * PERCENT).toFixed(3)).toString()}${UNIT.PERCENT}`;

export const formatWindow = (minutes: number): string =>
	match(minutes)
		.when(
			(value) => value % MINUTES_PER_DAY === 0,
			(value) => `${value / MINUTES_PER_DAY} ${UNIT.DAY}`,
		)
		.when(
			(value) => value % MINUTES_PER_HOUR === 0,
			(value) => `${value / MINUTES_PER_HOUR} ${UNIT.HOUR}`,
		)
		.otherwise((value) => `${value} ${UNIT.MINUTE}`);

export const formatDuration = (seconds: number): string => {
	const whole = Math.round(seconds);
	const minutes = Math.floor(whole / SECONDS_PER_MINUTE);
	const rest = whole % SECONDS_PER_MINUTE;
	return minutes === 0 ? `${rest} ${UNIT.SECOND}` : `${minutes} ${UNIT.MINUTE} ${rest} ${UNIT.SECOND}`;
};

export const formatMinutes = (minutes: number): string => `${formatNumber(minutes)} ${UNIT.MINUTE}`;

export const formatDays = (days: number): string => `${formatNumber(days)} ${UNIT.DAY}`;

export const formatDateWib = (iso: string): string => `${dateFormat.format(new Date(iso))} ${WIB}`;

export const formatMoney = (value: number, currency: string): string =>
	new Intl.NumberFormat(currency === "IDR" ? "id-ID" : LOCALE, {
		style: "currency",
		currency,
		maximumFractionDigits: currency === "IDR" ? 0 : 2,
	}).format(value);

export const shortPath = (path: string, keep = 3): string => {
	const parts = path.split(PATH_SEPARATOR);
	return A.length(parts) <= keep
		? path
		: `${ELLIPSIS}${PATH_SEPARATOR}${A.join(A.drop(parts, A.length(parts) - keep), PATH_SEPARATOR)}`;
};

export const formatMultiplier = (value: number): string => `${UNIT.TIMES}${formatNumber(value)}`;
