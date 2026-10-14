import { randomUUID } from "node:crypto";
import { A, D } from "@mobily/ts-belt";
import { CONSENT_ID_PREFIX } from "../domain/constants";
import type { TConsentInput, TConsentRecord, TConsentStore } from "./consent-schema";

export type TStoreOptions = {
	now: () => number;
	newId: () => string;
};

const DEFAULT_OPTIONS: TStoreOptions = {
	now: Date.now,
	newId: (): string => `${CONSENT_ID_PREFIX}${randomUUID().replace(/-/g, "")}`,
};

export const createMemoryConsentStore = (options: TStoreOptions = DEFAULT_OPTIONS): TConsentStore => {
	const bySubject = new Map<string, ReadonlyArray<TConsentRecord>>();
	return {
		record: (input: TConsentInput): TConsentRecord => {
			const consent: TConsentRecord = {
				...input,
				id: options.newId(),
				recorded_at: new Date(options.now()).toISOString(),
			};
			bySubject.set(input.subject_id, [...(bySubject.get(input.subject_id) ?? []), consent]);
			return consent;
		},
		latestFor: (subjectId: string): ReadonlyArray<TConsentRecord> => {
			const history = bySubject.get(subjectId) ?? [];
			const latest = A.reduce(history, {} as Record<string, TConsentRecord>, (byPurpose, consent) => ({
				...byPurpose,
				[consent.purpose]: consent,
			}));
			return A.sortBy(D.values(latest), (consent) => consent.purpose);
		},
	};
};
