import type { TBox } from "./shapes";

export const CANVAS = { WIDTH: 1280, HEIGHT: 816 } as const;

export const ACTOR = { X: 72, USERS_Y: 145, CI_Y: 690, RADIUS: 24 } as const;

export const EDGE_FRAME: TBox = { x: 140, y: 88, w: 176, h: 120 };
export const CDN_BOX: TBox = { x: 154, y: 116, w: 148, h: 58 };

export const REGION_FRAME: TBox = { x: 336, y: 88, w: 920, h: 688 };
export const STATIC_BOX: TBox = { x: 352, y: 112, w: 156, h: 66 };
export const REGISTRY_BOX: TBox = { x: 520, y: 112, w: 156, h: 66 };
export const SECRETS_BOX: TBox = { x: 688, y: 116, w: 156, h: 58 };
export const WAF_BOX: TBox = { x: 352, y: 248, w: 150, h: 66 };
export const DEPLOY_ROLE_BOX: TBox = { x: 352, y: 661, w: 150, h: 58 };

export const VPC_FRAME: TBox = { x: 520, y: 196, w: 556, h: 572 };
export const BANDS = {
	PUBLIC: { x: 528, y: 222, w: 540, h: 162 },
	PRIVATE: { x: 528, y: 390, w: 540, h: 198 },
	ISOLATED: { x: 528, y: 594, w: 540, h: 166 },
} as const satisfies Record<string, TBox>;
export const BAND_LABEL_X = 542;

export const ZONE = { X0: 556, WIDTH: 166, GAP: 6, TOP: 222, HEIGHT: 542 } as const;
export const zoneX = (index: number): number => ZONE.X0 + index * (ZONE.WIDTH + ZONE.GAP);

export const LOAD_BALANCER_BOX: TBox = { x: 568, y: 252, w: 484, h: 50 };
export const NAT_OFFSET = { X: 58, Y: 316, W: 100, H: 50 } as const;
export const TASK_OFFSET = { X: 12, Y: 404, W: 142, H: 66 } as const;
export const ENDPOINTS_BOX: TBox = { x: 740, y: 488, w: 312, h: 76 };
export const DATABASE_OFFSET = { X: 12, Y: 616, W: 142, H: 98 } as const;
export const TRAFFIC_LANE_OFFSET = 28;
export const LANE_LABEL_Y = 386;

export const CONTROL_COLUMN = { X: 1088, W: 152 } as const;
export const CONTROL_ROWS = {
	KEYS: { y: 196, h: 58 },
	TRAIL: { y: 262, h: 58 },
	AUDIT: { y: 328, h: 84 },
	GUARDDUTY: { y: 420, h: 58 },
	ALARMS: { y: 486, h: 70 },
	ALERTS: { y: 564, h: 58 },
} as const;

export const controlBox = (row: { y: number; h: number }): TBox => ({
	x: CONTROL_COLUMN.X,
	y: row.y,
	w: CONTROL_COLUMN.W,
	h: row.h,
});

export const LEGEND = { X: 24, Y: 796, STEP: 150, SWATCH: 18 } as const;
export const TITLE = { X: 24, Y: 40, SUBTITLE_Y: 60 } as const;
