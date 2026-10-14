import { z } from "zod";
import {
	CONSENT_CHANNELS,
	CONSENT_PURPOSES,
	SUBJECT_ID_PATTERN,
	type TConsentPurpose,
} from "../domain/constants";
import { FIELD_MESSAGE } from "../messages/errors/message";

export const subjectIdSchema = z.string().regex(SUBJECT_ID_PATTERN, FIELD_MESSAGE.SUBJECT_ID_FORMAT);

export const consentInputSchema = z.strictObject({
	subject_id: subjectIdSchema,
	purpose: z.enum(CONSENT_PURPOSES),
	granted: z.boolean(),
	channel: z.enum(CONSENT_CHANNELS),
});
export type TConsentInput = z.infer<typeof consentInputSchema>;

export type TConsentRecord = TConsentInput & {
	id: string;
	recorded_at: string;
};

export type TConsentStore = {
	record: (input: TConsentInput) => TConsentRecord;
	latestFor: (subjectId: string) => ReadonlyArray<TConsentRecord>;
};

export type TLatestByPurpose = Partial<Record<TConsentPurpose, TConsentRecord>>;
