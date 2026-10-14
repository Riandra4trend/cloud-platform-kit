import type { TPlatformReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { useRevealWhenActive } from "../../hooks/useRevealWhenActive";
import { formatDateWib } from "../../lib/format";
import { type TRoute, type TView, toHash, VIEWS } from "../../lib/routes";
import { NAV_LABEL, SHELL_MESSAGE } from "../../messages/shell/message";
import { BrandMark, NavIcon } from "./NavIcon";

type TSidebarProps = {
	route: TRoute;
	report: TPlatformReport | null;
	onNavigate: (view: TView) => void;
};

const Brand: FC = (): ReactElement => (
	<div className="flex items-center gap-3 px-2">
		<BrandMark />
		<div className="min-w-0">
			<p className="truncate text-body font-semibold leading-tight text-slate">{SHELL_MESSAGE.PRODUCT}</p>
			<p className="truncate font-mono text-caption leading-tight text-muted">{SHELL_MESSAGE.SUBTITLE}</p>
		</div>
	</div>
);

type TMetaProps = { report: TPlatformReport };

const Meta: FC<TMetaProps> = (props): ReactElement => (
	<dl className="hidden flex-col gap-2 border-t border-grid px-2 pt-4 text-caption lg:flex">
		<div>
			<dt className="text-muted">{SHELL_MESSAGE.VERSION}</dt>
			<dd className="font-mono text-slate">{`${SHELL_MESSAGE.VERSION_PREFIX}${props.report.product.version}`}</dd>
		</div>
		<div>
			<dt className="text-muted">{SHELL_MESSAGE.SYNTHESIZED}</dt>
			<dd className="tabular text-slate">{formatDateWib(props.report.generatedAt)}</dd>
		</div>
		<div>
			<dt className="text-muted">{SHELL_MESSAGE.TOOLCHAIN}</dt>
			<dd className="font-mono text-slate">{`${SHELL_MESSAGE.CDK_LIBRARY} ${props.report.toolchain.awsCdkLib}`}</dd>
			<dd className="font-mono text-slate">{`${SHELL_MESSAGE.CDK_NAG} ${props.report.toolchain.cdkNag}`}</dd>
		</div>
	</dl>
);

type TNavItemProps = {
	view: TView;
	route: TRoute;
	onNavigate: (view: TView) => void;
};

const NavItem: FC<TNavItemProps> = (props): ReactElement => {
	const active = props.view === props.route.view;
	const reveal = useRevealWhenActive<HTMLAnchorElement>(active);
	return (
		<li className="shrink-0">
			<a
				ref={reveal}
				href={toHash({ ...props.route, view: props.view })}
				aria-current={active ? "page" : undefined}
				onClick={(event) => {
					event.preventDefault();
					props.onNavigate(props.view);
				}}
				className={`flex items-center gap-2.5 rounded-sharp border-l-2 px-3 py-2 text-small font-medium ${active ? "border-slate bg-wash text-slate" : "border-transparent text-muted hover:bg-wash hover:text-slate"}`}
			>
				<NavIcon view={props.view} />
				{NAV_LABEL[props.view]}
			</a>
		</li>
	);
};

export const Sidebar: FC<TSidebarProps> = (props): ReactElement => (
	<aside className="flex flex-col gap-4 border-b border-grid bg-panel px-3 py-4 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0 lg:py-6">
		<Brand />
		<nav aria-label={SHELL_MESSAGE.NAVIGATION} className="lg:flex-1">
			<ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
				{A.map(VIEWS, (view) => (
					<NavItem key={view} view={view} route={props.route} onNavigate={props.onNavigate} />
				))}
			</ul>
		</nav>
		{props.report === null ? null : <Meta report={props.report} />}
	</aside>
);
