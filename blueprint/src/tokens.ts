export const BLUEPRINT_COLOR = {
	SLATE: "#0f172a",
	PAPER: "#f8fafc",
	SKY: "#0284c7",
	EMERALD: "#059669",
	AMBER: "#d97706",
	ROSE: "#e11d48",
	GRID: "#cbd5e1",
	MUTED: "#475569",
	PANEL: "#ffffff",
	WASH: "#f1f5f9",
	SKY_WASH: "#e0f2fe",
	EMERALD_WASH: "#ecfdf5",
	AMBER_WASH: "#fffbeb",
	ROSE_WASH: "#fff1f2",
} as const;
export type TBlueprintColor = (typeof BLUEPRINT_COLOR)[keyof typeof BLUEPRINT_COLOR];

export const BLUEPRINT_COLOR_ROLE = {
	SLATE: "Text, labels, resource names and every outline except compute",
	PAPER: "Page and diagram background",
	SKY: "Compute only: the container service, its tasks and their connectors",
	EMERALD: "Passing checks, drawn as a tick glyph beside a slate label",
	AMBER: "Warnings and acknowledged findings, drawn as a triangle glyph",
	ROSE: "Failing checks, drawn as a cross glyph",
	GRID: "Grid lines, table rules and dividers that never carry meaning",
	MUTED: "Secondary text such as captions and column headers",
	PANEL: "Raised surfaces: cards, tables and the diagram canvas",
	WASH: "Subnet bands, zebra rows and pressed states",
	SKY_WASH: "Compute subnet band behind sky outlines",
	EMERALD_WASH: "Background of a passing summary tile",
	AMBER_WASH: "Background of an acknowledged summary tile",
	ROSE_WASH: "Background of a failing summary tile",
} as const satisfies Record<keyof typeof BLUEPRINT_COLOR, string>;

export const BLUEPRINT_FONT = {
	SANS: "'Inter Variable', Inter, 'Segoe UI', system-ui, sans-serif",
	MONO: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, Consolas, monospace",
} as const;

export const BLUEPRINT_FONT_SIZE = {
	CAPTION: 12,
	SMALL: 13,
	BODY: 14,
	LEAD: 16,
	TITLE: 20,
	HEADLINE: 24,
	DISPLAY: 32,
} as const;

export const BLUEPRINT_SPACE = {
	XS: 4,
	SM: 8,
	MD: 12,
	LG: 16,
	XL: 24,
	XXL: 32,
	XXXL: 48,
} as const;

export const BLUEPRINT_RADIUS = {
	SHARP: 2,
	SOFT: 6,
	ROUND: 999,
} as const;

export const BLUEPRINT_STROKE = {
	HAIRLINE: 1,
	OUTLINE: 1.5,
	EMPHASIS: 2,
	DASH_REGION: "8 4",
	DASH_ZONE: "4 4",
} as const;

export const MIN_CONTRAST = {
	TEXT: 4.5,
	LARGE_TEXT: 3,
	NON_TEXT: 3,
} as const;
