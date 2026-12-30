import {Solve, SolveInput} from '@/types/solve';

// The shapes sanitizeSolve can normalize: full Solves from the local DB and
// (partial) SolveInputs headed for the server.
type SanitizableSolve = Partial<SolveInput> & Pick<Partial<Solve>, 'created_at' | 'demo_mode'>;

export function sanitizeSolve<T extends SanitizableSolve>(s: T): T {
	const solve: SanitizableSolve = {...s};
	delete solve.created_at;

	let startedAt: number | bigint | null | undefined = solve.started_at;
	let endedAt: number | bigint | null | undefined = solve.ended_at;
	if (startedAt && typeof startedAt === 'string') {
		startedAt = parseInt(startedAt, 10);
	}

	if (endedAt && typeof endedAt === 'string') {
		endedAt = parseInt(endedAt, 10);
	}

	solve.started_at = Number(startedAt) as any;
	solve.ended_at = Number(endedAt) as any;
	solve.dnf = !!solve.dnf;
	solve.plus_two = !!solve.plus_two;

	if (solve.trainer_name) {
		solve.session_id = null;
	}

	// Unset rather than 0, which costs nothing to store
	if (!solve.inspection_time && !solve.is_smart_cube) {
		solve.inspection_time = null;
	}

	if (!solve.is_smart_cube) {
		solve.is_smart_cube = false;
		delete solve.smart_timing_source;
	}

	solve.from_timer = true;
	if (
		!solve.session_id ||
		solve.match_id ||
		solve.trainer_name ||
		solve.game_session_id ||
		solve.training_session_id
	) {
		solve.from_timer = false;
	}

	// The mutations above only normalize values within the input's own shape
	return solve as T;
}
