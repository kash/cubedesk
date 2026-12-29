import type {GameType, MatchEndReason} from '@/generated/prisma/client';
import type {MatchType} from '@/shared/match/consts';
import type {EloLog} from '@/types/elo';
import type {MatchSolve} from '@/types/solve';
import type {PublicUserAccount} from '@/types/user';

export interface Match {
	id: string;
	winner_id?: string | null;
	link_code: string;
	spectate_code?: string | null;
	match_session_id: string;
	aborted: boolean;
	end_reason?: MatchEndReason | null;
	ended_at?: Date | null;
	started_at?: Date | null;
	created_at: Date;
	winner?: PublicUserAccount;
	match_session?: MatchSession;
	participants?: MatchParticipant[];
	elo_log?: EloLog[];
}

export type ClientMatch = Omit<Match, 'link_code'> & {link_code?: string};

export type SpectatorMatch = Omit<FullMatch, 'link_code'> & {link_code?: string};

export interface MatchSessionInput {
	min_players: number;
	max_players: number;
	match_type: MatchType;
	event_type?: string;
	head_to_head_target_win_count?: number;
}

export interface MatchSession {
	id: string;
	created_by_id: string | null;
	custom_match: boolean;
	match_type: string;
	rated: boolean | null;
	min_players: number;
	max_players: number;
	created_at: Date;
	game_options?: GameOptions;
	winner?: PublicUserAccount;
	created_by?: PublicUserAccount;
	participants?: MatchParticipant[];
	chat_messages?: ChatMessage[];
	matches?: Pick<Match, 'winner_id' | 'ended_at'>[];
}

export interface MatchParticipant {
	id: string;
	match_id: string;
	user_id: string;
	position: number;
	has_pending_solve?: boolean;
	solve_started_at?: Date | null;
	disconnected_at?: Date | null;
	resigned: boolean;
	forfeited: boolean;
	won: boolean;
	lost: boolean;
	created_at: Date;
	match?: Match;
	user?: PublicUserAccount;
	solves?: MatchSolve[];
}

/**
 * A match as returned by the server's match queries (see matchInclude in
 * server/models/match.ts), which always load participants (with user and
 * solves), the match session (with game options), and the elo log. The match
 * engine and game logic operate on this shape; use Match for bare rows.
 */
export interface FullMatch extends Match {
	match_session: FullMatchSession;
	participants: FullMatchParticipant[];
	elo_log: EloLog[];
}

export interface FullMatchSession extends MatchSession {
	match_type: MatchType;
	// Every session-creation path creates game options alongside the session
	game_options: GameOptions;
}

export interface FullMatchParticipant extends MatchParticipant {
	user: PublicUserAccount;
	solves: MatchSolve[];
}

export interface MatchLobby {
	id: string;
	user_id: string;
	client_id: string;
	event_type: string;
	player_count: number;
	elo: number;
	created_at: Date;
}

export interface GameOptions {
	id: string;
	game_session_id?: string | null;
	match_session_id?: string | null;
	game_type?: GameType;
	event_type: string;
	elimination_starting_time_seconds: number;
	elimination_percent_change_rate: number;
	head_to_head_target_win_count: number;
	gauntlet_time_multiplier: number;
}

export interface GameOptionsInput {
	event_type: string;
	game_type: MatchType;
	head_to_head_target_win_count?: number;
	gauntlet_time_multiplier?: number;
}

export interface ChatMessage {
	id: string;
	user_id: string;
	match_session_id: string;
	message: string;
	created_at: Date;
	match_session?: MatchSession;
	user?: PublicUserAccount;
}
