import type { ContentfulStatusCode } from "hono/utils/http-status";
import { ERROR_MESSAGE } from "./messages/errors/message";

export const ERROR_CODE = {
	VALIDATION: "validation_error",
	NOT_FOUND: "not_found",
	CONSENT_NOT_FOUND: "consent_not_found",
	PAYLOAD_TOO_LARGE: "payload_too_large",
	UNSUPPORTED_MEDIA_TYPE: "unsupported_media_type",
	NOT_READY: "not_ready",
	INTERNAL: "internal_error",
} as const;
export type TErrorCode = (typeof ERROR_CODE)[keyof typeof ERROR_CODE];

export const ERROR_STATUS = {
	[ERROR_CODE.VALIDATION]: 422,
	[ERROR_CODE.NOT_FOUND]: 404,
	[ERROR_CODE.CONSENT_NOT_FOUND]: 404,
	[ERROR_CODE.PAYLOAD_TOO_LARGE]: 413,
	[ERROR_CODE.UNSUPPORTED_MEDIA_TYPE]: 415,
	[ERROR_CODE.NOT_READY]: 503,
	[ERROR_CODE.INTERNAL]: 500,
} as const satisfies Record<TErrorCode, ContentfulStatusCode>;

export type TFieldIssue = { loc: ReadonlyArray<string | number>; msg: string };

export type TErrorBody = {
	error: { code: TErrorCode; message: string; details: unknown; request_id: string };
};

export class EServiceError extends Error {
	readonly code: TErrorCode;
	readonly details: unknown;

	constructor(code: TErrorCode, details: unknown = null) {
		super(code);
		this.name = new.target.name;
		this.code = code;
		this.details = details;
	}
}

export const isServiceError = (value: unknown): value is EServiceError => value instanceof EServiceError;

const MESSAGES: Readonly<Record<TErrorCode, string>> = ERROR_MESSAGE;

export const errorBody = (code: TErrorCode, requestId: string, details: unknown = null): TErrorBody => ({
	error: { code, message: MESSAGES[code], details, request_id: requestId },
});
