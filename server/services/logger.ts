import {styleText} from 'util';

type LogLevel = 'error' | 'warn' | 'info' | 'debug';
type LogMeta = Record<string, unknown>;
type LogMethod = (message: string, meta?: LogMeta) => void;

export type Logger = Record<LogLevel, LogMethod>;

const LEVELS: Record<LogLevel, number> = {error: 0, warn: 1, info: 2, debug: 3};

const LEVEL_COLORS = {
	error: 'red',
	warn: 'yellow',
	info: 'green',
	debug: 'blue',
} as const;

let maxLevel = LEVELS.info;
let pretty = false;
let defaultMeta: LogMeta = {};

function isLogLevel(value: string | undefined): value is LogLevel {
	return !!value && value in LEVELS;
}

function stringify(value: unknown) {
	const seen = new WeakSet<object>();
	return JSON.stringify(value, (_key, val) => {
		if (val instanceof Error) {
			val = {...val, name: val.name, message: val.message, stack: val.stack};
		}
		if (typeof val === 'object' && val !== null) {
			if (seen.has(val)) return '[Circular]';
			seen.add(val);
		}
		return val;
	});
}

function formatLocalTimestamp(date: Date) {
	const pad = (n: number) => String(n).padStart(2, '0');
	return (
		`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
		`${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
	);
}

function write(level: LogLevel, message: string, meta?: LogMeta) {
	if (LEVELS[level] > maxLevel) return;

	const metadata = {...defaultMeta, ...meta};
	const now = new Date();

	let line: string;
	if (pretty) {
		const color = LEVEL_COLORS[level];
		const metaStr = Object.keys(metadata).length ? ` | ${stringify(metadata)}` : '';
		line = `${styleText(color, level)} ${formatLocalTimestamp(now)}: ${styleText(color, message)}${metaStr}`;
	} else {
		line = stringify({level, message, metadata, timestamp: now.toISOString()});
	}

	process.stdout.write(`${line}\n`);
}

export const logger: Logger = {
	error: (message, meta) => write('error', message, meta),
	warn: (message, meta) => write('warn', message, meta),
	info: (message, meta) => write('info', message, meta),
	debug: (message, meta) => write('debug', message, meta),
};

export function initLogger() {
	const level = process.env.LOG_LEVEL;
	maxLevel = isLogLevel(level) ? LEVELS[level] : LEVELS.info;
	pretty = process.env.ENV === 'development';
	defaultMeta = {env: process.env.ENV};
}
