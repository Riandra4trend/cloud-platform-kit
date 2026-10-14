import { BLUEPRINT_COLOR, BLUEPRINT_STROKE } from "@cpk/blueprint";
import { A } from "@mobily/ts-belt";
import { DIAGRAM_MESSAGE } from "../messages/diagram/message";
import {
	ACTOR,
	CANVAS,
	CDN_BOX,
	CONTROL_ROWS,
	controlBox,
	DEPLOY_ROLE_BOX,
	EDGE_FRAME,
	LEGEND,
	LOAD_BALANCER_BOX,
	REGION_FRAME,
	REGISTRY_BOX,
	SECRETS_BOX,
	STATIC_BOX,
	TITLE,
	WAF_BOX,
} from "./layout";
import type { TDiagramModel } from "./model";
import { renderVpc } from "./render-vpc";
import {
	actorNode,
	computeNode,
	connector,
	connectorLabel,
	controlNode,
	datastoreNode,
	frame,
	gatewayNode,
	LABEL_SIDE,
	markers,
	TEXT_ANCHOR,
	text,
} from "./shapes";

const middleY = (box: { y: number; h: number }): number => box.y + box.h / 2;

const header = (model: TDiagramModel): string =>
	text(TITLE.X, TITLE.Y, `${DIAGRAM_MESSAGE.PRODUCT}: ${model.label}`, 18, { weight: 700 }) +
	text(TITLE.X, TITLE.SUBTITLE_Y, DIAGRAM_MESSAGE.SUBTITLE, 11, { mono: true, fill: BLUEPRINT_COLOR.MUTED }) +
	text(CANVAS.WIDTH - 24, TITLE.Y, `${model.environment} · ${model.region}`, 12, {
		mono: true,
		anchor: TEXT_ANCHOR.END,
		weight: 500,
	});

const edgeAndActors = (model: TDiagramModel): string =>
	actorNode(
		ACTOR.X,
		ACTOR.USERS_Y,
		ACTOR.RADIUS,
		{ title: DIAGRAM_MESSAGE.USERS, detail: DIAGRAM_MESSAGE.USERS_DETAIL },
		LABEL_SIDE.ABOVE,
	) +
	actorNode(ACTOR.X, ACTOR.CI_Y, ACTOR.RADIUS, {
		title: DIAGRAM_MESSAGE.CI,
		detail: DIAGRAM_MESSAGE.CI_DETAIL,
	}) +
	frame(EDGE_FRAME, DIAGRAM_MESSAGE.EDGE_FRAME, BLUEPRINT_STROKE.DASH_REGION) +
	gatewayNode(CDN_BOX, {
		title: DIAGRAM_MESSAGE.CDN,
		detail: model.priceClass,
		note: DIAGRAM_MESSAGE.CDN_NOTE,
	});

const regionalServices = (model: TDiagramModel): string =>
	frame(REGION_FRAME, `${model.region} · ${DIAGRAM_MESSAGE.REGION_SUFFIX}`, BLUEPRINT_STROKE.DASH_REGION) +
	datastoreNode(STATIC_BOX, { title: DIAGRAM_MESSAGE.STATIC_ASSETS, detail: DIAGRAM_MESSAGE.STATIC_DETAIL }) +
	datastoreNode(REGISTRY_BOX, { title: DIAGRAM_MESSAGE.REGISTRY, detail: DIAGRAM_MESSAGE.REGISTRY_DETAIL }) +
	controlNode(SECRETS_BOX, { title: DIAGRAM_MESSAGE.SECRETS, detail: DIAGRAM_MESSAGE.SECRETS_DETAIL }) +
	controlNode(WAF_BOX, {
		title: DIAGRAM_MESSAGE.WAF,
		detail: `${model.wafGroups} ${DIAGRAM_MESSAGE.WAF_GROUPS}`,
		note: `${DIAGRAM_MESSAGE.WAF_MODE}: ${model.wafMode}`,
	}) +
	controlNode(DEPLOY_ROLE_BOX, {
		title: DIAGRAM_MESSAGE.DEPLOY_ROLE,
		detail: DIAGRAM_MESSAGE.DEPLOY_ROLE_DETAIL,
	});

const controls = (model: TDiagramModel): string =>
	controlNode(controlBox(CONTROL_ROWS.KEYS), {
		title: `${DIAGRAM_MESSAGE.KEYS} (${model.keys})`,
		detail: DIAGRAM_MESSAGE.KEYS_DETAIL,
	}) +
	controlNode(controlBox(CONTROL_ROWS.TRAIL), {
		title: DIAGRAM_MESSAGE.TRAIL,
		detail: DIAGRAM_MESSAGE.TRAIL_DETAIL,
	}) +
	datastoreNode(controlBox(CONTROL_ROWS.AUDIT), {
		title: DIAGRAM_MESSAGE.AUDIT_BUCKET,
		detail: `${DIAGRAM_MESSAGE.OBJECT_LOCK} ${model.trailLock}`,
		note: `${model.trailDays} ${DIAGRAM_MESSAGE.DAYS}`,
	}) +
	controlNode(controlBox(CONTROL_ROWS.GUARDDUTY), {
		title: DIAGRAM_MESSAGE.GUARDDUTY,
		detail: model.guardDuty ? DIAGRAM_MESSAGE.GUARDDUTY_ON : DIAGRAM_MESSAGE.GUARDDUTY_OFF,
	}) +
	controlNode(controlBox(CONTROL_ROWS.ALARMS), {
		title: DIAGRAM_MESSAGE.ALARMS,
		detail: `${model.windowAlarms} ${DIAGRAM_MESSAGE.ALARMS_DETAIL}`,
		note: `${model.compositeAlarms} ${DIAGRAM_MESSAGE.ALARMS_NOTE}`,
	}) +
	controlNode(controlBox(CONTROL_ROWS.ALERTS), {
		title: DIAGRAM_MESSAGE.ALERTS,
		detail: DIAGRAM_MESSAGE.ALERTS_DETAIL,
	});

const connectors = (model: TDiagramModel): string => {
	const usersRight = ACTOR.X + ACTOR.RADIUS;
	const usersBottom = ACTOR.USERS_Y + ACTOR.RADIUS;
	const wafMiddle = middleY(WAF_BOX);
	return (
		connector([
			[usersRight, ACTOR.USERS_Y],
			[CDN_BOX.x, ACTOR.USERS_Y],
		]) +
		connector([
			[CDN_BOX.x + CDN_BOX.w, middleY(STATIC_BOX)],
			[STATIC_BOX.x, middleY(STATIC_BOX)],
		]) +
		connectorLabel([CDN_BOX.x + CDN_BOX.w + 4, middleY(STATIC_BOX) - 12], DIAGRAM_MESSAGE.OAC) +
		connector([
			[ACTOR.X, usersBottom],
			[ACTOR.X, wafMiddle],
			[WAF_BOX.x, wafMiddle],
		]) +
		connectorLabel([ACTOR.X + 10, wafMiddle - 12], `${DIAGRAM_MESSAGE.HTTPS} ${model.listenerPort}`) +
		connector([
			[WAF_BOX.x + WAF_BOX.w, middleY(LOAD_BALANCER_BOX)],
			[LOAD_BALANCER_BOX.x, middleY(LOAD_BALANCER_BOX)],
		]) +
		connector([
			[ACTOR.X + ACTOR.RADIUS, ACTOR.CI_Y],
			[DEPLOY_ROLE_BOX.x, ACTOR.CI_Y],
		])
	);
};

const LEGEND_ITEMS = [
	[DIAGRAM_MESSAGE.LEGEND_COMPUTE, computeNode],
	[DIAGRAM_MESSAGE.LEGEND_DATASTORE, datastoreNode],
	[DIAGRAM_MESSAGE.LEGEND_GATEWAY, gatewayNode],
	[DIAGRAM_MESSAGE.LEGEND_CONTROL, controlNode],
] as const;

const legend = (): string =>
	A.join(
		A.mapWithIndex(LEGEND_ITEMS, (index, [label, draw]) => {
			const x = LEGEND.X + index * LEGEND.STEP;
			return (
				draw({ x, y: LEGEND.Y - LEGEND.SWATCH + 4, w: 26, h: LEGEND.SWATCH }, { title: "" }) +
				text(x + 34, LEGEND.Y, label, 11, { mono: true, fill: BLUEPRINT_COLOR.MUTED })
			);
		}),
		"",
	) +
	actorNode(LEGEND.X + A.length(LEGEND_ITEMS) * LEGEND.STEP + 9, LEGEND.Y - 5, 9, { title: "" }) +
	text(LEGEND.X + A.length(LEGEND_ITEMS) * LEGEND.STEP + 26, LEGEND.Y, DIAGRAM_MESSAGE.LEGEND_ACTOR, 11, {
		mono: true,
		fill: BLUEPRINT_COLOR.MUTED,
	});

export const renderDiagram = (model: TDiagramModel): string =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS.WIDTH} ${CANVAS.HEIGHT}" width="${CANVAS.WIDTH}" height="${CANVAS.HEIGHT}" role="img" aria-label="${DIAGRAM_MESSAGE.PRODUCT} ${model.label}">${markers()}<rect width="${CANVAS.WIDTH}" height="${CANVAS.HEIGHT}" fill="${BLUEPRINT_COLOR.PAPER}"/><rect width="${CANVAS.WIDTH}" height="${CANVAS.HEIGHT}" fill="url(#grid)" opacity="0.55"/>${header(model)}${edgeAndActors(model)}${regionalServices(model)}${renderVpc(model)}${controls(model)}${connectors(model)}${legend()}</svg>\n`;
