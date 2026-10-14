import {
	BLUEPRINT_COLOR,
	BLUEPRINT_FONT,
	BLUEPRINT_RADIUS,
	BLUEPRINT_STROKE,
	SHAPE_KIND,
	SHAPE_STROKE,
	type TShapeKind,
} from "@cpk/blueprint";
import { A } from "@mobily/ts-belt";
import { match } from "ts-pattern";

export type TBox = { x: number; y: number; w: number; h: number };
export type TPoint = readonly [number, number];
export type TNodeLabel = { title: string; detail?: string; note?: string };

const ANCHOR = { START: "start", MIDDLE: "middle", END: "end" } as const;
type TAnchor = (typeof ANCHOR)[keyof typeof ANCHOR];
export const TEXT_ANCHOR = ANCHOR;

const CYLINDER_LID = 7;
const CHAR_WIDTH = 6.2;
const LABEL_PADDING = 6;
const DOUBLE_RULE_GAP = 4;

export const escapeXml = (value: string): string =>
	value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const text = (
	x: number,
	y: number,
	content: string,
	size: number,
	options: { mono?: boolean; weight?: number; fill?: string; anchor?: TAnchor; rotate?: number } = {},
): string =>
	`<text x="${x}" y="${y}"${options.rotate === undefined ? "" : ` transform="rotate(${options.rotate} ${x} ${y})"`} font-family="${escapeXml(options.mono === true ? BLUEPRINT_FONT.MONO : BLUEPRINT_FONT.SANS)}" font-size="${size}" font-weight="${options.weight ?? 400}" fill="${options.fill ?? BLUEPRINT_COLOR.SLATE}" text-anchor="${options.anchor ?? ANCHOR.START}">${escapeXml(content)}</text>`;

const nodeText = (box: TBox, label: TNodeLabel): string =>
	A.join(
		[
			text(box.x + 12, box.y + 20, label.title, 12.5, { weight: 600 }),
			label.detail === undefined
				? ""
				: text(box.x + 12, box.y + 36, label.detail, 10.5, { mono: true, fill: BLUEPRINT_COLOR.MUTED }),
			label.note === undefined
				? ""
				: text(box.x + 12, box.y + 51, label.note, 10.5, { mono: true, fill: BLUEPRINT_COLOR.MUTED }),
		],
		"",
	);

export const frame = (box: TBox, label: string, dash: string): string =>
	`<g data-shape="frame"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${BLUEPRINT_RADIUS.SOFT}" fill="none" stroke="${BLUEPRINT_COLOR.SLATE}" stroke-width="${BLUEPRINT_STROKE.HAIRLINE}" stroke-dasharray="${dash}"/>${text(box.x + 12, box.y + 18, label, 11, { mono: true, fill: BLUEPRINT_COLOR.SLATE, weight: 500 })}</g>`;

export const band = (box: TBox, label: string, labelX: number): string =>
	`<g data-shape="band"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="${BLUEPRINT_COLOR.WASH}" stroke="${BLUEPRINT_COLOR.GRID}" stroke-width="${BLUEPRINT_STROKE.HAIRLINE}"/>${text(labelX, box.y + box.h / 2, label, 10, { mono: true, fill: BLUEPRINT_COLOR.MUTED, anchor: ANCHOR.MIDDLE, rotate: -90 })}</g>`;

const rectNode = (kind: TShapeKind, box: TBox, label: TNodeLabel, radius: number, width: number): string =>
	`<g data-shape="${kind}"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${radius}" fill="${BLUEPRINT_COLOR.PANEL}" stroke="${SHAPE_STROKE[kind]}" stroke-width="${width}"/>${nodeText(box, label)}</g>`;

export const computeNode = (box: TBox, label: TNodeLabel): string =>
	rectNode(SHAPE_KIND.COMPUTE, box, label, 8, BLUEPRINT_STROKE.EMPHASIS);

export const gatewayNode = (box: TBox, label: TNodeLabel): string =>
	rectNode(SHAPE_KIND.GATEWAY, box, label, BLUEPRINT_RADIUS.SHARP, BLUEPRINT_STROKE.OUTLINE);

export const controlNode = (box: TBox, label: TNodeLabel): string => {
	const rule = (x: number): string =>
		`<line x1="${x}" y1="${box.y}" x2="${x}" y2="${box.y + box.h}" stroke="${BLUEPRINT_COLOR.SLATE}" stroke-width="${BLUEPRINT_STROKE.HAIRLINE}"/>`;
	return `<g data-shape="${SHAPE_KIND.CONTROL}"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${BLUEPRINT_RADIUS.SHARP}" fill="${BLUEPRINT_COLOR.PANEL}" stroke="${SHAPE_STROKE.control}" stroke-width="${BLUEPRINT_STROKE.OUTLINE}"/>${rule(box.x + DOUBLE_RULE_GAP)}${rule(box.x + DOUBLE_RULE_GAP * 2)}${nodeText({ ...box, x: box.x + DOUBLE_RULE_GAP * 2 }, label)}</g>`;
};

export const datastoreNode = (box: TBox, label: TNodeLabel): string => {
	const rx = box.w / 2;
	const body = `M${box.x},${box.y + CYLINDER_LID} a${rx},${CYLINDER_LID} 0 0 0 ${box.w},0 v${box.h - CYLINDER_LID * 2} a${rx},${CYLINDER_LID} 0 0 1 -${box.w},0 z`;
	const lid = `<ellipse cx="${box.x + rx}" cy="${box.y + CYLINDER_LID}" rx="${rx}" ry="${CYLINDER_LID}" fill="${BLUEPRINT_COLOR.PANEL}" stroke="${SHAPE_STROKE.datastore}" stroke-width="${BLUEPRINT_STROKE.OUTLINE}"/>`;
	return `<g data-shape="${SHAPE_KIND.DATASTORE}"><path d="${body}" fill="${BLUEPRINT_COLOR.PANEL}" stroke="${SHAPE_STROKE.datastore}" stroke-width="${BLUEPRINT_STROKE.OUTLINE}"/>${lid}${nodeText({ ...box, y: box.y + CYLINDER_LID }, label)}</g>`;
};

export const LABEL_SIDE = { ABOVE: -1, BELOW: 1 } as const;

export const actorNode = (
	cx: number,
	cy: number,
	radius: number,
	label: TNodeLabel,
	side: number = LABEL_SIDE.BELOW,
): string => {
	const titleY = side === LABEL_SIDE.BELOW ? cy + radius + 18 : cy - radius - 24;
	return `<g data-shape="${SHAPE_KIND.ACTOR}"><circle cx="${cx}" cy="${cy}" r="${radius}" fill="${BLUEPRINT_COLOR.PANEL}" stroke="${SHAPE_STROKE.actor}" stroke-width="${BLUEPRINT_STROKE.OUTLINE}"/>${text(cx, titleY, label.title, 12.5, { weight: 600, anchor: ANCHOR.MIDDLE })}${label.detail === undefined ? "" : text(cx, titleY + 15, label.detail, 10.5, { mono: true, fill: BLUEPRINT_COLOR.MUTED, anchor: ANCHOR.MIDDLE })}</g>`;
};

export const ARROW_ID = "arrow";

export const markers = (): string =>
	`<defs><marker id="${ARROW_ID}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${BLUEPRINT_COLOR.SLATE}"/></marker><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24,0 L0,0 0,24" fill="none" stroke="${BLUEPRINT_COLOR.GRID}" stroke-width="0.6"/></pattern></defs>`;

export const connectorLabel = (point: TPoint, content: string, anchor: TAnchor = ANCHOR.START): string => {
	const width = content.length * CHAR_WIDTH + LABEL_PADDING * 2;
	const left = match(anchor)
		.with(ANCHOR.MIDDLE, () => point[0] - width / 2)
		.with(ANCHOR.END, () => point[0] - width)
		.with(ANCHOR.START, () => point[0])
		.exhaustive();
	return `<g data-shape="connector-label"><rect x="${left}" y="${point[1] - 11}" width="${width}" height="16" rx="${BLUEPRINT_RADIUS.SHARP}" fill="${BLUEPRINT_COLOR.PAPER}" stroke="${BLUEPRINT_COLOR.GRID}" stroke-width="${BLUEPRINT_STROKE.HAIRLINE}"/>${text(left + LABEL_PADDING, point[1] + 1, content, 10.5, { mono: true })}</g>`;
};

export const connector = (points: ReadonlyArray<TPoint>, options: { dashed?: boolean } = {}): string => {
	const dash = options.dashed === true ? ` stroke-dasharray="${BLUEPRINT_STROKE.DASH_ZONE}"` : "";
	return `<polyline data-shape="connector" points="${A.join(
		A.map(points, ([x, y]) => `${x},${y}`),
		" ",
	)}" fill="none" stroke="${BLUEPRINT_COLOR.SLATE}" stroke-width="${BLUEPRINT_STROKE.OUTLINE}"${dash} marker-end="url(#${ARROW_ID})"/>`;
};
