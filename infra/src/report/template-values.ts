import { A, D, G } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import { TAG_KEY } from "../app/tags";
import type { TTemplateResource } from "./assembly-reader";

type TTagPair = { Key?: string; Value?: unknown };

export const propertyOf = (resource: TTemplateResource | null | undefined, key: string): unknown =>
	resource?.Properties?.[key];

export const numberOf = (value: unknown): number =>
	match(value)
		.when(G.isNumber, (number) => number)
		.when(
			(text): text is string => G.isString(text) && text.trim() !== "" && !Number.isNaN(Number(text)),
			(text) => Number(text),
		)
		.otherwise(() => 0);

export const isTrue = (value: unknown): boolean => value === true || value === "true";

export const tagsOf = (resource: TTemplateResource): Readonly<Record<string, string>> =>
	match(propertyOf(resource, "Tags"))
		.when(G.isArray, (pairs) =>
			D.fromPairs(
				A.filterMap(pairs as ReadonlyArray<TTagPair>, (pair) =>
					G.isString(pair.Key) && G.isString(pair.Value) ? ([pair.Key, pair.Value] as const) : undefined,
				),
			),
		)
		.when(G.isObject, (record) =>
			D.fromPairs(
				A.filterMap(D.toPairs(record as Record<string, unknown>), ([key, value]) =>
					G.isString(value) ? ([key, value] as const) : undefined,
				),
			),
		)
		.otherwise(() => ({}));

const JOIN = "Fn::Join";
const TOKEN_PLACEHOLDER = "token";

export const literalText = (value: unknown): string =>
	match(value)
		.when(G.isString, (text) => text)
		.when(
			(candidate) => G.isObject(candidate) && G.isArray((candidate as Record<string, unknown>)[JOIN]),
			(candidate) => {
				const [separator, parts] = (candidate as Record<string, unknown>)[JOIN] as [
					string,
					ReadonlyArray<unknown>,
				];
				return A.join(
					A.map(parts, (part) => (G.isString(part) ? part : TOKEN_PLACEHOLDER)),
					separator,
				);
			},
		)
		.otherwise(() => "");

export const classificationTag = (resource: TTemplateResource): string | null =>
	tagsOf(resource)[TAG_KEY.DATA_CLASSIFICATION] ?? null;

export const referencedLogicalId = (value: unknown): string | null => {
	const record = G.isObject(value) ? (value as Record<string, unknown>) : {};
	const getAtt = record["Fn::GetAtt"];
	const ref = record.Ref;
	return match({ getAtt, ref })
		.when(
			(pair) => G.isArray(pair.getAtt) && G.isString(pair.getAtt[0]),
			(pair) => (pair.getAtt as ReadonlyArray<string>)[0] ?? null,
		)
		.when(
			(pair) => G.isString(pair.ref),
			(pair) => pair.ref as string,
		)
		.otherwise(() => null);
};
