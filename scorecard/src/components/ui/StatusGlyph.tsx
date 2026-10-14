import { STATUS_GLYPH, type TStatusKind } from "@cpk/blueprint";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";

type TStatusGlyphProps = {
	kind: TStatusKind;
	size?: number;
	label?: string;
};

const DEFAULT_SIZE = 16;

export const StatusGlyph: FC<TStatusGlyphProps> = (props): ReactElement => {
	const glyph = STATUS_GLYPH[props.kind];
	const size = props.size ?? DEFAULT_SIZE;
	return (
		<svg
			width={size}
			height={size}
			viewBox={glyph.viewBox}
			fill="none"
			stroke={glyph.stroke}
			strokeWidth={1.6}
			strokeLinecap="round"
			strokeLinejoin="round"
			role={props.label === undefined ? undefined : "img"}
			aria-label={props.label}
			aria-hidden={props.label === undefined ? true : undefined}
			className="shrink-0"
		>
			{A.mapWithIndex(glyph.paths, (index, path) => (
				<path key={index} d={path} />
			))}
		</svg>
	);
};
