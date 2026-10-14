import { existsSync, readFileSync } from "node:fs";
import { PRICE_FILE_STATUS, type TPriceFileStatus } from "@cpk/contracts";
import { A, D } from "@mobily/ts-belt";
import { z } from "zod";
import { EInfraError, INFRA_ERROR_CODE } from "../platform/errors";

export const CURRENCY = { IDR: "IDR", USD: "USD" } as const;

export const priceFileSchema = z.object({
	currency: z.enum([CURRENCY.IDR, CURRENCY.USD]).nullable(),
	source: z.string().min(3).nullable(),
	capturedOn: z.iso.date().nullable(),
	prices: z.record(z.string().min(1), z.number().nonnegative().nullable()),
});
export type TPriceFile = z.infer<typeof priceFileSchema>;

export const EMPTY_PRICE_FILE: TPriceFile = { currency: null, source: null, capturedOn: null, prices: {} };

const PRICE_FILE_INVALID = "The price file does not match the expected shape";

export const loadPriceFile = (path: string): TPriceFile => {
	if (!existsSync(path)) {
		return EMPTY_PRICE_FILE;
	}
	const parsed = priceFileSchema.safeParse(JSON.parse(readFileSync(path, "utf8")));
	if (!parsed.success) {
		throw new EInfraError(
			INFRA_ERROR_CODE.PRICE_FILE_INVALID,
			PRICE_FILE_INVALID,
			A.map(parsed.error.issues, (issue) => ({
				path: A.join(A.map(issue.path, String), "."),
				message: issue.message,
			})),
		);
	}
	return parsed.data;
};

export const priceFileStatus = (file: TPriceFile, requiredKeys: ReadonlyArray<string>): TPriceFileStatus => {
	const known = A.filter(
		requiredKeys,
		(key) => D.get(file.prices, key) !== undefined && D.get(file.prices, key) !== null,
	);
	if (file.currency === null || A.isEmpty(known)) {
		return PRICE_FILE_STATUS.MISSING;
	}
	return A.length(known) === A.length(requiredKeys)
		? PRICE_FILE_STATUS.COMPLETE
		: PRICE_FILE_STATUS.INCOMPLETE;
};
