import type { FC, ReactElement, ReactNode } from "react";

type TPanelProps = {
	title: string;
	lead?: string;
	actions?: ReactNode;
	children: ReactNode;
	id?: string;
};

export const Panel: FC<TPanelProps> = (props): ReactElement => (
	<section aria-labelledby={props.id} className="rounded-soft border border-grid bg-panel">
		<header className="flex flex-wrap items-start justify-between gap-3 border-b border-grid px-5 py-4">
			<div className="min-w-0">
				<h2 id={props.id} className="text-lead font-semibold text-slate">
					{props.title}
				</h2>
				{props.lead === undefined ? null : <p className="mt-1 text-small text-muted">{props.lead}</p>}
			</div>
			{props.actions}
		</header>
		<div className="px-5 py-4">{props.children}</div>
	</section>
);
