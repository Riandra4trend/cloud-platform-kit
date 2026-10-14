import type { FC, ReactElement, ReactNode } from "react";

type TPageHeaderProps = {
	title: string;
	lead: string;
	aside?: ReactNode;
};

export const PageHeader: FC<TPageHeaderProps> = (props): ReactElement => (
	<header className="flex flex-wrap items-end justify-between gap-4">
		<div className="max-w-3xl">
			<h1 className="text-headline font-semibold tracking-tight text-slate">{props.title}</h1>
			<p className="mt-1 text-body text-muted">{props.lead}</p>
		</div>
		{props.aside}
	</header>
);
