import { platformReportSchema, REPORT_FILE, type TPlatformReport } from "@cpk/contracts";
import { useCallback, useEffect, useState } from "react";

export const REPORT_STATUS = { LOADING: "loading", READY: "ready", ERROR: "error" } as const;
export const REPORT_ERROR = { MISSING: "missing", INVALID: "invalid", UNREACHABLE: "unreachable" } as const;
export type TReportError = (typeof REPORT_ERROR)[keyof typeof REPORT_ERROR];

export type TReportState =
	| { status: typeof REPORT_STATUS.LOADING }
	| { status: typeof REPORT_STATUS.READY; report: TPlatformReport }
	| { status: typeof REPORT_STATUS.ERROR; reason: TReportError };

export const REPORT_URL = `./${REPORT_FILE.DIRECTORY}/${REPORT_FILE.NAME}`;

export type TFetch = (input: string) => Promise<Response>;

export const loadReport = async (fetcher: TFetch): Promise<TReportState> => {
	try {
		const response = await fetcher(REPORT_URL);
		if (!response.ok) {
			return { status: REPORT_STATUS.ERROR, reason: REPORT_ERROR.MISSING };
		}
		const parsed = platformReportSchema.safeParse(await response.json());
		return parsed.success
			? { status: REPORT_STATUS.READY, report: parsed.data }
			: { status: REPORT_STATUS.ERROR, reason: REPORT_ERROR.INVALID };
	} catch {
		return { status: REPORT_STATUS.ERROR, reason: REPORT_ERROR.UNREACHABLE };
	}
};

export const usePlatformReport = (fetcher: TFetch = fetch): { state: TReportState; retry: () => void } => {
	const [state, setState] = useState<TReportState>({ status: REPORT_STATUS.LOADING });
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let active = true;
		setState({ status: REPORT_STATUS.LOADING });
		loadReport(fetcher).then((next) => {
			if (active) {
				setState(next);
			}
		});
		return (): void => {
			active = false;
		};
	}, [attempt]);
	const retry = useCallback((): void => setAttempt((value) => value + 1), []);
	return { state, retry };
};
