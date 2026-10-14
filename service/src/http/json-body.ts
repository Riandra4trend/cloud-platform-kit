import type { Context } from "hono";
import { HEADER, MEDIA_TYPE } from "../domain/constants";
import { ERROR_CODE, EServiceError } from "../errors";
import { FIELD_MESSAGE } from "../messages/errors/message";
import type { TAppEnv } from "./app-env";

const BODY_LOCATION = "body";

export const readJsonBody = async (c: Context<TAppEnv>, maxBytes: number): Promise<unknown> => {
	const contentType = c.req.header(HEADER.CONTENT_TYPE) ?? "";
	if (!contentType.toLowerCase().startsWith(MEDIA_TYPE.JSON)) {
		throw new EServiceError(ERROR_CODE.UNSUPPORTED_MEDIA_TYPE);
	}
	const raw = await c.req.text();
	if (Buffer.byteLength(raw, "utf8") > maxBytes) {
		throw new EServiceError(ERROR_CODE.PAYLOAD_TOO_LARGE, { max_bytes: maxBytes });
	}
	try {
		return JSON.parse(raw);
	} catch {
		throw new EServiceError(ERROR_CODE.VALIDATION, [
			{ loc: [BODY_LOCATION], msg: FIELD_MESSAGE.BODY_NOT_JSON },
		]);
	}
};
