import { A, D, G } from "@mobily/ts-belt";
import { match, P } from "ts-pattern";

export const REDACTED = "[REDACTED]";
export const TRUNCATED = "[TRUNCATED]";

const MAX_DEPTH = 6;
const MAX_ARRAY_ITEMS = 50;

const SENSITIVE_KEYS: ReadonlySet<string> = new Set([
	"authorization",
	"proxyauthorization",
	"cookie",
	"setcookie",
	"password",
	"passwd",
	"secret",
	"secretaccesskey",
	"accesskeyid",
	"sessiontoken",
	"token",
	"accesstoken",
	"refreshtoken",
	"apikey",
	"xapikey",
	"privatekey",
	"connectionstring",
	"databaseurl",
	"email",
	"phone",
	"phonenumber",
	"nik",
	"npwp",
	"clientip",
	"clientaddress",
	"useragent",
	"body",
]);

const SECRET_PATTERNS: ReadonlyArray<RegExp> = [
	/Bearer\s+[A-Za-z0-9._~+/=-]+/g,
	/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
	/postgres(?:ql)?:\/\/[^\s"']+/g,
	/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
	/(?:\+62|\b62|\b0)[\s-]?8\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,5}\b/g,
	/\b\d{16}\b/g,
];

const normaliseKey = (key: string): string => key.toLowerCase().replace(/[^a-z]/g, "");

export const redactString = (value: string): string =>
	A.reduce(SECRET_PATTERNS, value, (text, pattern) => text.replace(pattern, REDACTED));

const redactError = (error: Error): Record<string, unknown> => ({
	name: error.name,
	message: redactString(error.message),
});

export const redactValue = (value: unknown, depth = 0): unknown =>
	match(value)
		.when(
			() => depth > MAX_DEPTH,
			() => TRUNCATED,
		)
		.with(P.string, (text) => redactString(text))
		.when(G.isError, (error) => redactError(error))
		.when(G.isArray, (items) =>
			A.map(A.take(items as ReadonlyArray<unknown>, MAX_ARRAY_ITEMS), (item) => redactValue(item, depth + 1)),
		)
		.when(G.isObject, (record) => redactFields(record as Record<string, unknown>, depth + 1))
		.otherwise((other) => other);

export const redactFields = (fields: Readonly<Record<string, unknown>>, depth = 0): Record<string, unknown> =>
	D.fromPairs(
		A.map(D.toPairs(fields as Record<string, unknown>), ([key, value]): readonly [string, unknown] => [
			key,
			SENSITIVE_KEYS.has(normaliseKey(key)) ? REDACTED : redactValue(value, depth),
		]),
	);
