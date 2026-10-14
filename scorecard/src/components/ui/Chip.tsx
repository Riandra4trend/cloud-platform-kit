import type { FC, ReactElement, ReactNode } from "react";
import { match } from "ts-pattern";

export const CHIP_TONE = { NEUTRAL: "neutral", COMPUTE: "compute", QUIET: "quiet" } as const;
type TChipTone = (typeof CHIP_TONE)[keyof typeof CHIP_TONE];

type TChipProps = {
	children: ReactNode;
	tone?: TChipTone;
	mono?: boolean;
};

const toneClass = (tone: TChipTone): string =>
	match(tone)
		.with(CHIP_TONE.COMPUTE, () => "border-sky bg-sky-wash")
		.with(CHIP_TONE.QUIET, () => "border-grid bg-wash")
		.with(CHIP_TONE.NEUTRAL, () => "border-grid bg-panel")
		.exhaustive();

export const Chip: FC<TChipProps> = (props): ReactElement => (
	<span
		className={`inline-flex items-center gap-1 whitespace-nowrap rounded-sharp border px-1.5 py-0.5 text-caption leading-tight text-slate ${toneClass(props.tone ?? CHIP_TONE.NEUTRAL)} ${props.mono === true ? "font-mono" : ""}`}
	>
		{props.children}
	</span>
);
