import type {ImportableData} from '@/components/settings/data/import-data/ImportData';
import type {EVENT_TYPES} from '@/util/cubes/event_types';
import {generateUUID} from '@/shared/code';
import {parseCsvRecords} from '@/shared/csv';
import {MAX_IMPORT_SOLVES} from '@/shared/request_limits';
import {SolveInput} from '@/types/solve';

const header = 'Puzzle,Category,Time(millis),Date(millis),Scramble,Penalty,Comment';
const events = new Map<string, keyof typeof EVENT_TYPES>([
	['222', '222'],
	['333', '333'],
	['444', '444'],
	['555', '555'],
	['666', '666'],
	['777', '777'],
	['mega', 'minx'],
	['pyra', 'pyram'],
	['skewb', 'skewb'],
	['clock', 'clock'],
	['sq1', 'sq1'],
]);

export function parseTwistyTimerData(text: string): ImportableData {
	const backup = text.trimStart();
	if (backup.split(/\r?\n/, 1)[0] !== header) {
		throw new Error('Choose a Twisty Timer .txt file created with Export → For backup.');
	}

	const [, ...rows] = parseCsvRecords(backup, MAX_IMPORT_SOLVES, {
		delimiter: ';',
		literalQuotes: true,
	});
	if (!rows.length) throw new Error('No solves found in this Twisty Timer backup.');

	const sessions: ImportableData['sessions'] = [];
	const ids = new Map<string, string>();
	const sessionIdEventTypeMap: Record<string, string> = {};
	const sourceTypes: Record<string, string> = {};
	const solves = rows.map((row, index): SolveInput => {
		const [puzzle, category, time, date, scramble, penalty, notes] = row;
		const milliseconds = Number(time);
		const ended = Number(date);
		const raw = milliseconds - (penalty === '1' ? 2000 : 0);
		if (
			row.length !== 7 ||
			!puzzle.trim() ||
			!/^\d+$/.test(time) ||
			!/^\d+$/.test(date) ||
			!Number.isSafeInteger(milliseconds) ||
			raw < 0 ||
			!Number.isFinite(new Date(ended).getTime()) ||
			!['0', '1', '2'].includes(penalty)
		) {
			throw new Error(`Invalid Twisty Timer solve ${index + 1}. Check the backup file.`);
		}

		const key = JSON.stringify([puzzle, category]);
		let id = ids.get(key);
		if (!id) {
			id = generateUUID();
			ids.set(key, id);
			sessions.push({id, name: category.trim() || 'Default Session'});
			sessionIdEventTypeMap[id] = events.get(puzzle) ?? '';
			sourceTypes[id] = puzzle;
		}
		return {
			session_id: id,
			event_type: sessionIdEventTypeMap[id],
			time: penalty === '2' ? -1 : milliseconds / 1000,
			raw_time: raw / 1000,
			plus_two: penalty === '1',
			dnf: penalty === '2',
			started_at: ended ? ended - raw : null,
			ended_at: ended || null,
			scramble: scramble.trim().replace(/\s+/g, ' '),
			notes,
		};
	});

	return {sessions, solves, sessionIdEventTypeMap, sourceTypes};
}
