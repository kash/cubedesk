import type {SmartTimingSource} from '@/generated/prisma/enums';
import type {SmartDevice} from '@/types/smart-device';
import type {PublicUserAccount} from '@/types/user';

// Mirrors solveInputSchema (server/trpc/routers/solve.ts), where every field is nullish
export interface SolveInput {
	id?: string | null;
	time?: number | null;
	raw_time?: number | null;
	phase_splits_ms?: number[];
	event_type?: string | null;
	scramble?: string | null;
	game_session_id?: string | null;
	session_id?: string | null;
	// BigInt columns; the client sends epoch-ms numbers and Prisma accepts them
	started_at?: number | null;
	ended_at?: number | null;
	dnf?: boolean | null;
	plus_two?: boolean | null;
	bulk?: boolean | null;
	notes?: string | null;
	from_timer?: boolean | null;
	trainer_name?: string | null;
	is_smart_cube?: boolean | null;
	training_session_id?: string | null;
	smart_device_id?: string | null;
	match_id?: string | null;
	match_participant_id?: string | null;
	smart_turn_count?: number | null;
	smart_turns?: string | null;
	smart_timing_source?: SmartTimingSource | null;
	inspection_time?: number | null;
}

// Nullability mirrors the Prisma schema, except event_type/scramble/time, which
// every solve-creation path provides even though the columns allow null.
export interface Solve {
	id: string;
	time: number;
	raw_time: number | null;
	phase_splits_ms?: number[];
	event_type: string;
	scramble: string;
	game_session_id: string | null;
	from_timer: boolean;
	training_session_id?: string | null;
	session_id: string | null;
	user_id: string;
	bulk: boolean;
	started_at: number | null;
	ended_at: number | null;
	dnf: boolean;
	plus_two: boolean;
	notes: string | null;
	trainer_name: string | null;
	source_solve_id?: string | null;
	// Deleted by sanitizeSolve before solves are sent to the server
	created_at?: Date;
	is_smart_cube: boolean;
	smart_device_id: string | null;
	match_id: string | null;
	match_participant_id: string | null;
	smart_turn_count: number | null;
	smart_turns: string | null;
	smart_timing_source?: SmartTimingSource | null;
	smart_gyro?: string | null;
	inspection_time: number | null;
	// Client-only flag for anonymous/demo solves — never persisted, so DB rows omit it
	demo_mode?: boolean;
	share_code: string | null;
	solve_method_steps?: SolveMethodStep[];
	smart_stats?: SmartSolveStats | null;
	solve_views?: SolveView[];
	smart_device?: SmartDevice;
	user?: PublicUserAccount;
}

export type SolveSummary = Pick<
	Solve,
	'time' | 'event_type' | 'scramble' | 'dnf' | 'plus_two' | 'ended_at'
>;

export type PublishedSolve = SolveSummary & Pick<Solve, 'started_at'>;

export type MatchSolve = SolveSummary & Pick<Solve, 'id' | 'user_id' | 'raw_time' | 'created_at'>;

export interface SolveAnalysis extends Pick<
	Solve,
	'time' | 'raw_time' | 'smart_turn_count' | 'inspection_time' | 'smart_stats'
> {
	solve_method_steps?: SolveStepSummary[];
}

export type SolveMethod = 'cfop' | 'roux' | 'zz';

export interface SolverMove {
	turn: string;
	end: number;
}

export interface SmartSolveStats {
	turn_count: number;
	quarter_turn_count: number;
	duration: number;
	tps: number;
	cross_face: string | null;
	method?: SolveMethod | null;
	methods?: SolveMethod[] | null;
	orientation?: string | null;
	moves?: SolverMove[] | null;
	recognition_time: number | null;
	execution_time: number | null;
	pause_count: number;
	pause_time: number;
	longest_pause: number;
	fluency: number;
}

export interface SolveStepSummary {
	turn_count: number;
	quarter_turn_count: number;
	turns: string | null;
	total_time: number | null;
	execution_time: number;
	tps: number | null;
	recognition_time: number;
	oll_case_key: string | null;
	pll_case_key: string | null;
	case_key?: string | null;
	case_name: string | null;
	parent_name: string | null;
	step_name: string;
	slot: string | null;
	block?: string | null;
	skipped: boolean;
}

export interface SolveMethodStep extends SolveStepSummary {
	id: string;
	solve_id: string;
	method_name: string;
	step_index: number;
	created_at: Date;
	solve?: Solve;
}

export interface SolveView {
	id: string;
	solve_id: string;
	viewer_id: string;
	user_id: string;
	created_at: Date;
	viewer?: PublicUserAccount;
	user?: PublicUserAccount;
}
