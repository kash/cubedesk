import type {ImportableData} from '@/components/settings/data/import-data/ImportData';
import {generateUUID} from '@/shared/code';
import {parseCsvRecords} from '@/shared/csv';
import {MAX_IMPORT_SOLVES} from '@/shared/request_limits';
import {encodeSmartTurns} from '@/shared/smart_turns';
import {SolveInput} from '@/types/solve';
import {z} from 'zod';

const integer = z
	.union([z.number(), z.string().trim().regex(/^\d+$/).transform(Number)])
	.pipe(z.int32().nonnegative());
const timestamps = z.union([
	z.array(z.number()),
	z
		.string()
		.trim()
		.transform((s) => (s ? s.split(/\s+/).map(Number) : [])),
]);
const acubemySolve = z.object({
	date: z.iso.datetime({offset: true}),
	total_time: integer,
	scramble: z.string().nullish(),
	session_name: z.string().nullish(),
	turns: integer.nullish().catch(null),
	raw_solution: z.string().nullish(),
	raw_timestamps: timestamps.nullish(),
	solution: z.string().nullish(),
	move_times: timestamps.nullish(),
});

function readRows(text: string): unknown[] {
	if (text.startsWith('[') || text.startsWith('{')) {
		try {
			const rows: unknown = JSON.parse(text);
			if (Array.isArray(rows)) return rows;
		} catch {
			throw new Error('Could not read the Acubemy JSON file.');
		}
		throw new Error('Expected a list of Acubemy solves.');
	}

	const [header, ...rows] = parseCsvRecords(text, MAX_IMPORT_SOLVES);
	const columns = header?.map((name) => name.trim());
	if (
		!columns?.includes('total_time') ||
		!columns.includes('date') ||
		new Set(columns).size !== columns.length
	) {
		throw new Error('Choose a valid Acubemy CSV or JSON export.');
	}
	return rows.map((row, index) => {
		if (row.length !== columns.length) throw new Error(`Invalid Acubemy CSV row ${index + 2}.`);
		return Object.fromEntries(columns.map((name, i) => [name, row[i]]));
	});
}

function recording(moves?: string | null, times?: number[] | null) {
	if (!moves?.trim() || !times?.length) return;
	const turns = moves.trim().split(/\s+/);
	if (
		turns.length !== times.length ||
		!turns.every((turn) => /^[URFDLB][2']?$/.test(turn)) ||
		!times.every((ms, i) => Number.isSafeInteger(ms) && ms >= (times[i - 1] ?? 0))
	)
		return;

	return {
		smart_turns: encodeSmartTurns(turns.map((turn, i) => ({turn, completedAt: times[i]}))),
		smart_turn_count: turns.length,
	};
}

export function parseAcubemyData(txt: string): ImportableData {
	const rows = readRows(txt.trimStart());
	if (!rows.length) throw new Error('No Acubemy solves found in this file.');

	const sessions = new Map<string, string>();
	const sessionIdEventTypeMap: Record<string, string> = {};
	const solves = rows.map((row, index): SolveInput => {
		const parsed = acubemySolve.safeParse(row);
		if (!parsed.success) {
			const field = String(parsed.error.issues[0].path[0] ?? 'data').replaceAll('_', ' ');
			throw new Error(`Invalid ${field} in Acubemy solve ${index + 1}.`);
		}
		const solve = parsed.data;
		const name = solve.session_name?.trim() || 'Default Session';
		let id = sessions.get(name);
		if (!id) {
			id = generateUUID();
			sessions.set(name, id);
			sessionIdEventTypeMap[id] = '333';
		}
		const started = Date.parse(solve.date);
		const time = solve.total_time / 1000;
		const recorded =
			recording(solve.raw_solution, solve.raw_timestamps) ??
			recording(solve.solution, solve.move_times);
		return {
			session_id: id,
			event_type: sessionIdEventTypeMap[id],
			time,
			raw_time: time,
			scramble: (solve.scramble ?? '').trim().replace(/\s+/g, ' '),
			started_at: started,
			ended_at: started + solve.total_time,
			is_smart_cube: !!recorded,
			smart_turns: recorded?.smart_turns,
			smart_turn_count: recorded ? (solve.turns ?? recorded.smart_turn_count) : undefined,
		};
	});

	return {
		sessions: Array.from(sessions, ([name, id]) => ({id, name})),
		sessionIdEventTypeMap,
		solves,
	};
}
