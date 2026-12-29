import type {SolveInput} from '@/types/solve';

type ImportCandidate = Pick<
	SolveInput,
	'event_type' | 'raw_time' | 'time' | 'plus_two' | 'scramble'
> & {started_at?: number | bigint | null};

export function rawMilliseconds(solve: ImportCandidate) {
	const seconds = solve.raw_time ?? (solve.time ?? 0) - (solve.plus_two ? 2 : 0);
	return Math.max(0, Math.round(seconds * 1000));
}

function importKey(solve: ImportCandidate) {
	const event = solve.event_type === 'pyraminx' ? 'pyram' : solve.event_type;
	const scramble = (solve.scramble ?? '').trim().replace(/\s+/g, ' ');
	return JSON.stringify([event, Number(solve.started_at), rawMilliseconds(solve), scramble]);
}

function matchableStart(solve: SolveInput) {
	if (!solve.session_id || solve.trainer_name || !solve.event_type) return null;
	return solve.started_at && solve.started_at > 0 ? solve.started_at : null;
}

export function importStartTimes(solves: SolveInput[]) {
	const starts = new Set<number>();
	for (const solve of solves) {
		const start = matchableStart(solve);
		if (start !== null) starts.add(start);
	}
	return starts;
}

export function newImportSolves(solves: SolveInput[], existing: ImportCandidate[]) {
	const seen = new Set(existing.map(importKey));
	return solves.filter((solve) => {
		if (matchableStart(solve) === null) return true;
		const key = importKey(solve);
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}
