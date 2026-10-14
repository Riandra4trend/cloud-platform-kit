import { D } from "@mobily/ts-belt";
import { defaultTextMapGetter, ROOT_CONTEXT, SpanKind, SpanStatusCode } from "@opentelemetry/api";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import {
	ATTR_HTTP_REQUEST_METHOD,
	ATTR_HTTP_RESPONSE_STATUS_CODE,
	ATTR_HTTP_ROUTE,
	ATTR_URL_SCHEME,
} from "@opentelemetry/semantic-conventions";
import type { MiddlewareHandler } from "hono";
import type { TTelemetry } from "../telemetry/telemetry";
import { CONTEXT_VAR, type TAppEnv } from "./app-env";

const propagator = new W3CTraceContextPropagator();
const SERVER_ERROR = 500;
const MILLISECONDS_PER_SECOND = 1000;
const UNMATCHED_ROUTE = "unmatched";
const HTTP_SCHEME = "http";
const WILDCARD = "/*";

export const ALLOWED_SPAN_ATTRIBUTES: ReadonlyArray<string> = [
	ATTR_HTTP_REQUEST_METHOD,
	ATTR_HTTP_ROUTE,
	ATTR_HTTP_RESPONSE_STATUS_CODE,
	ATTR_URL_SCHEME,
];

const headerRecord = (headers: Headers): Record<string, string> => D.fromPairs([...headers.entries()]);

const routeOf = (routePath: string): string =>
	routePath === WILDCARD || routePath === "" ? UNMATCHED_ROUTE : routePath;

export const httpTracing =
	(telemetry: TTelemetry): MiddlewareHandler<TAppEnv> =>
	async (c, next): Promise<void> => {
		const parent = propagator.extract(ROOT_CONTEXT, headerRecord(c.req.raw.headers), defaultTextMapGetter);
		const method = c.req.method;
		const span = telemetry.tracer.startSpan(
			method,
			{
				kind: SpanKind.SERVER,
				attributes: { [ATTR_HTTP_REQUEST_METHOD]: method, [ATTR_URL_SCHEME]: HTTP_SCHEME },
			},
			parent,
		);
		const spanContext = span.spanContext();
		c.set(CONTEXT_VAR.SPAN, span);
		c.set(
			CONTEXT_VAR.LOGGER,
			c.get(CONTEXT_VAR.LOGGER).child({ trace_id: spanContext.traceId, span_id: spanContext.spanId }),
		);
		const started = performance.now();
		await next();
		const route = routeOf(c.req.routePath);
		const status = c.res.status;
		span.updateName(`${method} ${route}`);
		span.setAttributes({ [ATTR_HTTP_ROUTE]: route, [ATTR_HTTP_RESPONSE_STATUS_CODE]: status });
		if (status >= SERVER_ERROR) {
			span.setStatus({ code: SpanStatusCode.ERROR });
		}
		span.end();
		telemetry.requestDuration.record((performance.now() - started) / MILLISECONDS_PER_SECOND, {
			[ATTR_HTTP_REQUEST_METHOD]: method,
			[ATTR_HTTP_ROUTE]: route,
			[ATTR_HTTP_RESPONSE_STATUS_CODE]: status,
		});
	};
