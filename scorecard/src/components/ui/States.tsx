import { STATUS_KIND } from "@cpk/blueprint";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { STATE_MESSAGE } from "../../messages/states/message";
import { StatusGlyph } from "./StatusGlyph";

type TEmptyStateProps = {
	title: string;
	body: string;
	actionLabel?: string;
	onAction?: () => void;
};

export const EmptyState: FC<TEmptyStateProps> = (props): ReactElement => (
	<div className="flex flex-col items-center gap-2 rounded-soft border border-dashed border-grid bg-wash px-6 py-10 text-center">
		<StatusGlyph kind={STATUS_KIND.INFO} size={22} />
		<p className="font-semibold text-slate">{props.title}</p>
		<p className="max-w-md text-small text-muted">{props.body}</p>
		{props.onAction === undefined ? null : (
			<button
				type="button"
				onClick={props.onAction}
				className="mt-2 rounded-sharp border border-slate bg-panel px-3 py-1.5 text-small font-medium text-slate hover:bg-wash"
			>
				{props.actionLabel}
			</button>
		)}
	</div>
);

type TErrorStateProps = {
	body: string;
	onRetry: () => void;
};

export const ErrorState: FC<TErrorStateProps> = (props): ReactElement => (
	<div
		role="alert"
		className="mx-auto mt-16 flex max-w-xl flex-col gap-3 rounded-soft border border-grid bg-panel p-8"
	>
		<div className="flex items-center gap-2">
			<StatusGlyph kind={STATUS_KIND.FAIL} size={22} />
			<h1 className="text-title font-semibold text-slate">{STATE_MESSAGE.ERROR_TITLE}</h1>
		</div>
		<p className="text-body text-slate">{props.body}</p>
		<button
			type="button"
			onClick={props.onRetry}
			className="self-start rounded-sharp border border-slate bg-slate px-4 py-2 text-small font-medium text-white hover:bg-muted"
		>
			{STATE_MESSAGE.RETRY}
		</button>
	</div>
);

const SKELETON_BLOCKS = [0, 1, 2, 3] as const;

export const LoadingState: FC = (): ReactElement => (
	<div className="flex flex-col gap-6" role="status" aria-live="polite">
		<span className="sr-only">{STATE_MESSAGE.LOADING}</span>
		<div className="h-8 w-72 motion-safe:animate-pulse rounded-sharp bg-wash" />
		<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
			{A.map(SKELETON_BLOCKS, (block) => (
				<div
					key={block}
					className="h-32 motion-safe:animate-pulse rounded-soft border border-grid bg-panel"
				/>
			))}
		</div>
		<div className="h-72 motion-safe:animate-pulse rounded-soft border border-grid bg-panel" />
	</div>
);
