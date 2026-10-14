import { A } from "@mobily/ts-belt";
import { Hono } from "hono";
import { API_PATH, ROUTE_PARAM, SUBJECT_ID_PATTERN } from "../domain/constants";
import { ERROR_CODE, EServiceError } from "../errors";
import { CONTEXT_VAR, type TAppEnv } from "../http/app-env";
import { readJsonBody } from "../http/json-body";
import { FIELD_MESSAGE } from "../messages/errors/message";
import { LOG_EVENT } from "../platform/log-events";
import type { TTelemetry } from "../telemetry/telemetry";
import { consentInputSchema, type TConsentStore } from "./consent-schema";

export type TConsentDependencies = {
	store: TConsentStore;
	telemetry: TTelemetry;
	maxBodyBytes: number;
};

const CREATED = 201;
const OK = 200;
const PATH_LOCATION = "path";

export const consentRoutes = (deps: TConsentDependencies): Hono<TAppEnv> => {
	const routes = new Hono<TAppEnv>();
	routes.post(API_PATH.CONSENTS, async (c) => {
		const input = consentInputSchema.parse(await readJsonBody(c, deps.maxBodyBytes));
		const consent = deps.store.record(input);
		deps.telemetry.consentsRecorded.add(1, { purpose: consent.purpose, granted: consent.granted });
		c.get(CONTEXT_VAR.LOGGER).info(LOG_EVENT.CONSENT_RECORDED, {
			consent_id: consent.id,
			purpose: consent.purpose,
			granted: consent.granted,
			channel: consent.channel,
		});
		return c.json({ consent }, CREATED);
	});
	routes.get(API_PATH.SUBJECT_CONSENTS, (c) => {
		const subjectId = c.req.param(ROUTE_PARAM.SUBJECT_ID);
		if (!SUBJECT_ID_PATTERN.test(subjectId)) {
			throw new EServiceError(ERROR_CODE.VALIDATION, [
				{ loc: [PATH_LOCATION, ROUTE_PARAM.SUBJECT_ID], msg: FIELD_MESSAGE.SUBJECT_ID_FORMAT },
			]);
		}
		const consents = deps.store.latestFor(subjectId);
		if (A.isEmpty(consents)) {
			throw new EServiceError(ERROR_CODE.CONSENT_NOT_FOUND);
		}
		return c.json({ subject_id: subjectId, consents }, OK);
	});
	return routes;
};
