import type { TPlatformReport } from "@cpk/contracts";
import type { FC, ReactElement, ReactNode } from "react";
import type { TRoute, TView } from "../../lib/routes";
import { SHELL_MESSAGE } from "../../messages/shell/message";
import { Sidebar } from "./Sidebar";

type TAppShellProps = {
	route: TRoute;
	report: TPlatformReport | null;
	onNavigate: (view: TView) => void;
	topBar?: ReactNode;
	children: ReactNode;
};

const MAIN_ID = "main";

export const AppShell: FC<TAppShellProps> = (props): ReactElement => (
	<div className="min-h-screen lg:flex">
		<a
			href={`#${MAIN_ID}`}
			className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:bg-panel focus:px-3 focus:py-2"
		>
			{SHELL_MESSAGE.SKIP_TO_CONTENT}
		</a>
		<Sidebar route={props.route} report={props.report} onNavigate={props.onNavigate} />
		<div className="flex min-w-0 flex-1 flex-col">
			{props.topBar}
			<main id={MAIN_ID} className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
				<div className="mx-auto flex max-w-[1180px] flex-col gap-6">{props.children}</div>
			</main>
			<footer className="border-t border-grid px-4 py-4 text-caption text-muted sm:px-8">
				{SHELL_MESSAGE.SOURCE_NOTE}
			</footer>
		</div>
	</div>
);
