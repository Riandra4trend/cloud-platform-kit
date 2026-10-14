import { redactFields } from "./redact";

export const LOG_LEVEL = {
	DEBUG: "debug",
	INFO: "info",
	WARN: "warn",
	ERROR: "error",
	SILENT: "silent",
} as const;
export type TLogLevel = (typeof LOG_LEVEL)[keyof typeof LOG_LEVEL];

const LEVEL_RANK: Record<TLogLevel, number> = {
	[LOG_LEVEL.DEBUG]: 10,
	[LOG_LEVEL.INFO]: 20,
	[LOG_LEVEL.WARN]: 30,
	[LOG_LEVEL.ERROR]: 40,
	[LOG_LEVEL.SILENT]: 100,
};

export type TLogFields = Readonly<Record<string, unknown>>;
export type TLogWrite = (event: string, fields?: TLogFields) => void;

export type TLogger = {
	debug: TLogWrite;
	info: TLogWrite;
	warn: TLogWrite;
	error: TLogWrite;
	child: (fields: TLogFields) => TLogger;
};

export type TLogSink = (line: string) => void;

export type TLoggerOptions = {
	service: string;
	version: string;
	env: string;
	level: TLogLevel;
	sink?: TLogSink;
	now?: () => number;
};

const stdoutSink: TLogSink = (line: string): void => {
	process.stdout.write(`${line}\n`);
};

export const createLogger = (options: TLoggerOptions, base: TLogFields = {}): TLogger => {
	const sink = options.sink ?? stdoutSink;
	const now = options.now ?? Date.now;
	const writer =
		(level: TLogLevel): TLogWrite =>
		(event: string, fields: TLogFields = {}): void => {
			if (LEVEL_RANK[level] < LEVEL_RANK[options.level]) {
				return;
			}
			sink(
				JSON.stringify({
					ts: new Date(now()).toISOString(),
					level,
					service: options.service,
					version: options.version,
					env: options.env,
					msg: event,
					...redactFields({ ...base, ...fields }),
				}),
			);
		};
	return {
		debug: writer(LOG_LEVEL.DEBUG),
		info: writer(LOG_LEVEL.INFO),
		warn: writer(LOG_LEVEL.WARN),
		error: writer(LOG_LEVEL.ERROR),
		child: (fields: TLogFields): TLogger => createLogger(options, { ...base, ...fields }),
	};
};

export const isLogLevel = (value: string | undefined): value is TLogLevel =>
	value !== undefined && value in LEVEL_RANK;

export const logLevelFrom = (value: string | undefined, fallback: TLogLevel): TLogLevel =>
	isLogLevel(value) ? value : fallback;
