import type {ImportableData} from '@/components/settings/data/import-data/ImportData';
import type {EVENT_TYPES} from '@/util/cubes/event_types';
import {generateUUID} from '@/shared/code';
import {rawMilliseconds} from '@/shared/import';
import {Session, SessionInput} from '@/types/session';
import {Solve, SolveInput} from '@/types/solve';

const scrambleTypes = {
	'222': ['222so', '222', '222o', '2223', '222eg', '222eg0', '222eg1', '222eg2'],
	'333': ['333', '333wca', '333o', '333noob'],
	'444': ['444wca', '444', '444yj', '444m', '4edge'],
	'555': ['555wca', '555', '5edge'],
	'666': ['666wca', '666', '666si', '666p', '666s', '6edge'],
	'777': ['777wca', '777', '777si', '777p', '777s', '7edge'],
	'333oh': ['333oh'],
	'333bl': ['333ni', '333bf', '333bld', '333bl'],
	clock: ['clkwca', 'clock'],
	minx: ['mgmp', 'mgmc', 'mgmo', 'minx'],
	pyram: ['pyrso', 'pyro', 'pyrm', 'pyrl4e', 'pyr4c', 'pyrnb', 'pyram', 'pyraminx'],
	skewb: ['skbso', 'ksbso', 'skbo', 'skb', 'skbnb', 'skewb'],
	sq1: ['sqrs', 'sq1t', 'sq1h', 'sqrcsp', 'sq1'],
	fto: ['ftoso', 'fto'],
} satisfies Partial<Record<keyof typeof EVENT_TYPES, string[]>>;

const events = new Map<string, string>();
const scramblers = new Map<string, string>();
for (const [event, types] of Object.entries(scrambleTypes)) {
	scramblers.set(event, types[0]);
	for (const type of types) events.set(type, event);
}

type CsTimerSolve = [[number, number, ...number[]], string, string, number];

interface SessionData {
	name?: string | number;
	rank?: number;
	scr?: string;
	opt?: {scrType?: string; phases?: number};
}

function decode<T>(value: T | string): T {
	return typeof value === 'string' ? JSON.parse(value) : value;
}

export function parseCsTimerData(txt: string): ImportableData {
	let data: {
		properties: string | {sessionData?: string | Record<string, SessionData>};
		[key: `session${string}`]: string | CsTimerSolve[];
	};
	let metadata: Record<string, SessionData>;
	try {
		data = JSON.parse(txt);
		const properties = decode(data.properties);
		metadata = decode(properties.sessionData ?? {});
	} catch {
		throw new Error('Invalid input. Could not parse csTimer data.');
	}

	const keys = new Set(Object.keys(metadata).filter((key) => /^\d+$/.test(key)));
	for (const key of Object.keys(data)) {
		if (/^session\d+$/.test(key)) keys.add(key.slice(7));
	}
	if (!keys.size) throw new Error('No csTimer sessions found in this file.');

	const sessions: SessionInput[] = [];
	const solves: SolveInput[] = [];
	const sessionIdEventTypeMap: Record<string, string> = {};
	const sourceTypes: Record<string, string> = {};
	for (const key of keys) {
		const session = metadata[key];
		const id = generateUUID();
		const name = String(session?.name ?? key);
		const source = String(session?.opt?.scrType ?? session?.scr ?? '');
		const event = events.get(source) ?? '';
		sessionIdEventTypeMap[id] = event;
		sourceTypes[id] = source;
		sessions.push({id, name, order: session?.rank ?? Number(key)});
		const rows = decode<CsTimerSolve[]>(data[`session${key}`] ?? []);
		if (!Array.isArray(rows)) throw new Error(`Invalid session “${name}”.`);
		for (const row of rows) {
			const [[penalty, milliseconds, ...splits], scramble, notes, timestamp] = row;
			const started = Math.round(Number(timestamp) * 1000);
			if (
				![-1, 0, 2000].includes(penalty) ||
				!Number.isFinite(milliseconds) ||
				milliseconds < 0
			) {
				throw new Error(`Invalid time or penalty in session “${name}”.`);
			}
			const raw = milliseconds / 1000;
			solves.push({
				time: penalty === -1 ? -1 : raw + penalty / 1000,
				raw_time: raw,
				plus_two: penalty === 2000,
				dnf: penalty === -1,
				phase_splits_ms: splits.length ? splits.reverse() : undefined,
				scramble: (scramble ?? '').trim().replace(/\s+/g, ' '),
				event_type: event,
				session_id: id,
				notes: notes || '',
				started_at: started || null,
				ended_at: started ? started + Math.round(milliseconds) : null,
			});
		}
	}
	sessions.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
	return {sessions, solves, sessionIdEventTypeMap, sourceTypes};
}

export function csTimerSessions(sessions: Session[], solves: Solve[]) {
	const groups = new Map<string, Map<string, Solve[]>>();
	for (const solve of solves) {
		if (!solve.session_id) continue;
		const session = groups.get(solve.session_id) ?? new Map<string, Solve[]>();
		groups.set(solve.session_id, session);
		const event = solve.event_type === 'pyraminx' ? 'pyram' : solve.event_type;
		const rows = session.get(event) ?? [];
		session.set(event, rows);
		rows.push(solve);
	}

	return sessions.flatMap(({id, name}) => {
		const session = groups.get(id);
		if (!session) return [];
		return Array.from(session, ([event, rows]) => ({
			name,
			event,
			scrType: scramblers.get(event) ?? 'input',
			mixed: session.size > 1,
			solves: rows.sort((a, b) => (a.started_at ?? 0) - (b.started_at ?? 0)),
		}));
	});
}

export function exportCsTimerData(sessions: ReturnType<typeof csTimerSessions>) {
	const data: Record<string, CsTimerSolve[]> = {};
	const metadata: Record<string, SessionData> = {};
	sessions.forEach(({name, scrType, solves}, index) => {
		const rank = index + 1;
		let phases = 1;
		data[`session${rank}`] = solves.map((solve): CsTimerSolve => {
			const penalty = solve.dnf ? -1 : solve.plus_two ? 2000 : 0;
			const splits = solve.phase_splits_ms ?? [];
			phases = Math.max(phases, splits.length + 1);
			return [
				[penalty, rawMilliseconds(solve), ...splits.slice().reverse()],
				solve.scramble || '',
				solve.notes || '',
				(solve.started_at || 0) / 1000,
			];
		});
		metadata[rank] = {name, rank, opt: {scrType, phases}};
	});
	return JSON.stringify({
		...data,
		properties: {session: 1, sessionN: sessions.length, sessionData: JSON.stringify(metadata)},
	});
}
