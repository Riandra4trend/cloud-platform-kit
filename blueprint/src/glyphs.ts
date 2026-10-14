import { BLUEPRINT_COLOR } from "./tokens";

export const STATUS_KIND = {
	PASS: "pass",
	WARN: "warn",
	FAIL: "fail",
	INFO: "info",
} as const;
export type TStatusKind = (typeof STATUS_KIND)[keyof typeof STATUS_KIND];

export type TGlyph = {
	viewBox: string;
	paths: ReadonlyArray<string>;
	stroke: string;
};

const VIEW_BOX = "0 0 16 16";
const CIRCLE = "M8 1.75a6.25 6.25 0 1 1 0 12.5a6.25 6.25 0 0 1 0-12.5Z";

export const STATUS_GLYPH: Readonly<Record<TStatusKind, TGlyph>> = {
	[STATUS_KIND.PASS]: {
		viewBox: VIEW_BOX,
		paths: [CIRCLE, "M5.1 8.3l2 2l3.9-4.4"],
		stroke: BLUEPRINT_COLOR.EMERALD,
	},
	[STATUS_KIND.WARN]: {
		viewBox: VIEW_BOX,
		paths: ["M8 1.9l6.5 11.6H1.5Z", "M8 6.2v3.4", "M8 11.5v0.3"],
		stroke: BLUEPRINT_COLOR.AMBER,
	},
	[STATUS_KIND.FAIL]: {
		viewBox: VIEW_BOX,
		paths: [CIRCLE, "M5.7 5.7l4.6 4.6", "M10.3 5.7l-4.6 4.6"],
		stroke: BLUEPRINT_COLOR.ROSE,
	},
	[STATUS_KIND.INFO]: {
		viewBox: VIEW_BOX,
		paths: [CIRCLE, "M8 7.2v4", "M8 4.9v0.3"],
		stroke: BLUEPRINT_COLOR.SLATE,
	},
};

export const SHAPE_KIND = {
	COMPUTE: "compute",
	DATASTORE: "datastore",
	GATEWAY: "gateway",
	CONTROL: "control",
	ACTOR: "actor",
} as const;
export type TShapeKind = (typeof SHAPE_KIND)[keyof typeof SHAPE_KIND];

export const SHAPE_STROKE: Readonly<Record<TShapeKind, string>> = {
	[SHAPE_KIND.COMPUTE]: BLUEPRINT_COLOR.SKY,
	[SHAPE_KIND.DATASTORE]: BLUEPRINT_COLOR.SLATE,
	[SHAPE_KIND.GATEWAY]: BLUEPRINT_COLOR.SLATE,
	[SHAPE_KIND.CONTROL]: BLUEPRINT_COLOR.SLATE,
	[SHAPE_KIND.ACTOR]: BLUEPRINT_COLOR.SLATE,
};

export const SHAPE_DESCRIPTION: Readonly<Record<TShapeKind, string>> = {
	[SHAPE_KIND.COMPUTE]: "Rounded box with a sky outline: containers and the service that runs them",
	[SHAPE_KIND.DATASTORE]: "Cylinder: anything that keeps data at rest, from the database to a log bucket",
	[SHAPE_KIND.GATEWAY]:
		"Square-cornered box: traffic paths such as load balancers, NAT, endpoints and the CDN",
	[SHAPE_KIND.CONTROL]: "Box with a double rule on the left: keys, audit, detection, secrets and alarms",
	[SHAPE_KIND.ACTOR]: "Circle: people and systems outside the platform, such as users and CI",
};
