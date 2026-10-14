import { STATUS_KIND, type TStatusKind } from "@cpk/blueprint";
import type { FC, ReactElement, ReactNode } from "react";
import { match } from "ts-pattern";
import { StatusGlyph } from "./StatusGlyph";

type TTileProps = {
	eyebrow: string;
	value: string;
	detail: ReactNode;
	status?: TStatusKind;
};

const toneOf = (status: TStatusKind | undefined): string =>
	match(status)
		.with(STATUS_KIND.PASS, () => "bg-emerald-wash")
		.with(STATUS_KIND.WARN, () => "bg-amber-wash")
		.with(STATUS_KIND.FAIL, () => "bg-rose-wash")
		.otherwise(() => "bg-panel");

export const Tile: FC<TTileProps> = (props): ReactElement => (
	<article
		className={`flex flex-col gap-2 rounded-soft border border-grid px-5 py-4 ${toneOf(props.status)}`}
	>
		<p className="font-mono text-caption uppercase tracking-wide text-muted">{props.eyebrow}</p>
		<div className="flex items-center gap-2">
			{props.status === undefined ? null : <StatusGlyph kind={props.status} size={22} />}
			<p className="tabular text-headline font-semibold leading-none text-slate">{props.value}</p>
		</div>
		<div className="text-small text-slate">{props.detail}</div>
	</article>
);
