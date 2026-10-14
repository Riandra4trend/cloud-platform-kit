import { BLUEPRINT_COLOR } from "@cpk/blueprint";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { type TView, VIEW } from "../../lib/routes";

const ICON_PATHS: Readonly<Record<TView, ReadonlyArray<string>>> = {
	[VIEW.OVERVIEW]: ["M2.5 2.5h4.5v4.5H2.5z", "M9 2.5h4.5v4.5H9z", "M2.5 9h4.5v4.5H2.5z", "M9 9h4.5v4.5H9z"],
	[VIEW.ARCHITECTURE]: [
		"M2 2.5h5v3.5H2z",
		"M9 10h5v3.5H9z",
		"M4.5 6v5.75H9",
		"M11.5 6.5V10",
		"M9 4.25h2.5v2.25",
	],
	[VIEW.POLICY]: [
		"M8 1.75l5.25 2v4.5c0 3-2.25 5.1-5.25 6-3-0.9-5.25-3-5.25-6v-4.5z",
		"M5.6 8.2l1.7 1.7l3.1-3.4",
	],
	[VIEW.RESOURCES]: ["M2.5 3.5h11", "M2.5 8h11", "M2.5 12.5h11", "M5 2v3", "M10 6.5v3", "M7 11v3"],
	[VIEW.SLO]: ["M1.75 9.5h2.5l1.75-5 2.5 9 1.75-5.5h4"],
	[VIEW.ENVIRONMENTS]: ["M2.5 2.5h3v11h-3z", "M6.5 2.5h3v11h-3z", "M10.5 2.5h3v11h-3z"],
	[VIEW.COST]: ["M8 1.75v12.5", "M11 4.5H6.75a1.75 1.75 0 0 0 0 3.5h2.5a1.75 1.75 0 0 1 0 3.5H4.75"],
};

type TNavIconProps = { view: TView };

export const NavIcon: FC<TNavIconProps> = (props): ReactElement => (
	<svg
		width="16"
		height="16"
		viewBox="0 0 16 16"
		fill="none"
		stroke="currentColor"
		strokeWidth="1.4"
		strokeLinecap="round"
		strokeLinejoin="round"
		aria-hidden="true"
		className="shrink-0"
	>
		{A.mapWithIndex(ICON_PATHS[props.view], (index, path) => (
			<path key={index} d={path} />
		))}
	</svg>
);

export const BrandMark: FC = (): ReactElement => (
	<svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="shrink-0">
		<rect
			x="2.5"
			y="2.5"
			width="27"
			height="27"
			rx="3"
			fill={BLUEPRINT_COLOR.PAPER}
			stroke={BLUEPRINT_COLOR.SLATE}
			strokeWidth="1.5"
		/>
		<path
			d="M2.5 11.5h27M2.5 20.5h27M11.5 2.5v27M20.5 2.5v27"
			stroke={BLUEPRINT_COLOR.GRID}
			strokeWidth="1"
		/>
		<rect
			x="11.5"
			y="11.5"
			width="9"
			height="9"
			rx="1.5"
			fill={BLUEPRINT_COLOR.PANEL}
			stroke={BLUEPRINT_COLOR.SKY}
			strokeWidth="1.8"
		/>
		<path
			d="M6 25l2.5 2.2L13 22.5"
			stroke={BLUEPRINT_COLOR.EMERALD}
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
		/>
	</svg>
);
