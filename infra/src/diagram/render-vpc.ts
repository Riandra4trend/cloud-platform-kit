import { BLUEPRINT_STROKE } from "@cpk/blueprint";
import { A } from "@mobily/ts-belt";
import { DIAGRAM_MESSAGE, ENGINE_LABEL } from "../messages/diagram/message";
import {
	BAND_LABEL_X,
	BANDS,
	DATABASE_OFFSET,
	ENDPOINTS_BOX,
	LANE_LABEL_Y,
	LOAD_BALANCER_BOX,
	NAT_OFFSET,
	TASK_OFFSET,
	TRAFFIC_LANE_OFFSET,
	VPC_FRAME,
	ZONE,
	zoneX,
} from "./layout";
import type { TDiagramModel } from "./model";
import {
	band,
	computeNode,
	connector,
	connectorLabel,
	datastoreNode,
	frame,
	gatewayNode,
	type TBox,
	TEXT_ANCHOR,
} from "./shapes";

const SEPARATOR = ", ";
const ENDPOINT_PORT = 443;

const zoneSuffix = (zone: string): string => zone.slice(-1);

const halves = (items: ReadonlyArray<string>): readonly [string, string] => {
	const middle = Math.ceil(A.length(items) / 2);
	return [A.join(A.take(items, middle), SEPARATOR), A.join(A.drop(items, middle), SEPARATOR)];
};

const offsetBox = (index: number, offset: { X: number; Y: number; W: number; H: number }): TBox => ({
	x: zoneX(index) + offset.X,
	y: offset.Y,
	w: offset.W,
	h: offset.H,
});

const zoneFrames = (model: TDiagramModel): string =>
	A.join(
		A.mapWithIndex(model.zones, (index, zone) =>
			frame(
				{ x: zoneX(index), y: ZONE.TOP, w: ZONE.WIDTH, h: ZONE.HEIGHT },
				zone,
				BLUEPRINT_STROKE.DASH_ZONE,
			),
		),
		"",
	);

const publicBand = (model: TDiagramModel): string => {
	const nats = A.map(model.natZones, (zone) => {
		const index = A.getIndexBy(model.zones, (candidate) => candidate === zone) ?? 0;
		return gatewayNode(offsetBox(index, NAT_OFFSET), {
			title: DIAGRAM_MESSAGE.NAT,
			detail: `${DIAGRAM_MESSAGE.ZONE} ${zoneSuffix(zone)}`,
		});
	});
	const balancer = gatewayNode(LOAD_BALANCER_BOX, {
		title: DIAGRAM_MESSAGE.LOAD_BALANCER,
		detail: `${DIAGRAM_MESSAGE.HTTPS} ${model.listenerPort}, ${DIAGRAM_MESSAGE.LOAD_BALANCER_DETAIL}`,
	});
	return balancer + A.join(nats, "");
};

const privateBand = (model: TDiagramModel): string => {
	const [firstHalf, secondHalf] = halves(model.interfaceEndpoints);
	const tasks = A.mapWithIndex(model.taskZones, (index) =>
		computeNode(offsetBox(index, TASK_OFFSET), {
			title: DIAGRAM_MESSAGE.TASK,
			detail: model.taskSize,
			note: DIAGRAM_MESSAGE.TASK_NOTE,
		}),
	);
	const endpoints = gatewayNode(ENDPOINTS_BOX, {
		title: `${DIAGRAM_MESSAGE.ENDPOINTS} (${A.length(model.interfaceEndpoints) + A.length(model.gatewayEndpoints)})`,
		detail: `${firstHalf}${SEPARATOR}`,
		note: `${secondHalf}${SEPARATOR}${A.join(model.gatewayEndpoints, SEPARATOR)}`,
	});
	return A.join(tasks, "") + endpoints;
};

const isolatedBand = (model: TDiagramModel): string => {
	const title = `${ENGINE_LABEL[model.databaseEngine] ?? model.databaseEngine} ${model.databaseVersion}`;
	const primary = datastoreNode(offsetBox(0, DATABASE_OFFSET), {
		title,
		detail: model.databaseClass,
		note: DIAGRAM_MESSAGE.PRIMARY,
	});
	const standby = model.multiAz
		? datastoreNode(offsetBox(1, DATABASE_OFFSET), {
				title,
				detail: model.databaseClass,
				note: DIAGRAM_MESSAGE.STANDBY,
			})
		: "";
	return primary + standby;
};

const trafficLines = (model: TDiagramModel): string => {
	const balancerBottom = LOAD_BALANCER_BOX.y + LOAD_BALANCER_BOX.h;
	const toTasks = A.mapWithIndex(model.taskZones, (index) => {
		const x = zoneX(index) + TRAFFIC_LANE_OFFSET;
		return connector([
			[x, balancerBottom],
			[x, TASK_OFFSET.Y],
		]);
	});
	const firstTaskCentre = zoneX(0) + TASK_OFFSET.X + TASK_OFFSET.W / 2;
	const toDatabase = connector([
		[firstTaskCentre, TASK_OFFSET.Y + TASK_OFFSET.H],
		[firstTaskCentre, DATABASE_OFFSET.Y],
	]);
	const databaseMiddle = DATABASE_OFFSET.Y + DATABASE_OFFSET.H / 2;
	const standbyLink = model.multiAz
		? connector(
				[
					[zoneX(0) + DATABASE_OFFSET.X + DATABASE_OFFSET.W, databaseMiddle],
					[zoneX(1) + DATABASE_OFFSET.X, databaseMiddle],
				],
				{ dashed: true },
			) + connectorLabel([zoneX(1) - 12, databaseMiddle - 10], DIAGRAM_MESSAGE.SYNC, TEXT_ANCHOR.MIDDLE)
		: "";
	const toEndpoints = connector([
		[firstTaskCentre + 40, TASK_OFFSET.Y + TASK_OFFSET.H],
		[firstTaskCentre + 40, ENDPOINTS_BOX.y + ENDPOINTS_BOX.h / 2],
		[ENDPOINTS_BOX.x, ENDPOINTS_BOX.y + ENDPOINTS_BOX.h / 2],
	]);
	return (
		A.join(toTasks, "") +
		connectorLabel(
			[zoneX(0) + TRAFFIC_LANE_OFFSET + 6, LANE_LABEL_Y],
			`${DIAGRAM_MESSAGE.HTTP} ${model.servicePort}`,
		) +
		toDatabase +
		connectorLabel(
			[firstTaskCentre + 6, DATABASE_OFFSET.Y - 14],
			`${DIAGRAM_MESSAGE.TCP} ${model.databasePort}, ${DIAGRAM_MESSAGE.TLS_REQUIRED}`,
		) +
		toEndpoints +
		connectorLabel(
			[firstTaskCentre + 46, ENDPOINTS_BOX.y + ENDPOINTS_BOX.h / 2 - 12],
			`${DIAGRAM_MESSAGE.HTTPS} ${ENDPOINT_PORT}`,
		) +
		standbyLink
	);
};

export const renderVpc = (model: TDiagramModel): string =>
	frame(VPC_FRAME, `${DIAGRAM_MESSAGE.VPC_FRAME}, ${A.length(model.zones)} ${DIAGRAM_MESSAGE.ZONES}`, "") +
	band(BANDS.PUBLIC, DIAGRAM_MESSAGE.BAND_PUBLIC, BAND_LABEL_X) +
	band(BANDS.PRIVATE, DIAGRAM_MESSAGE.BAND_PRIVATE, BAND_LABEL_X) +
	band(BANDS.ISOLATED, DIAGRAM_MESSAGE.BAND_ISOLATED, BAND_LABEL_X) +
	zoneFrames(model) +
	publicBand(model) +
	privateBand(model) +
	isolatedBand(model) +
	trafficLines(model);
