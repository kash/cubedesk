export type Stats = {
	friend_count: number;
	matches_played: number;
	matches_won: number;
	matches_lost: number;
	profile_views: number;
	match_solve_count: number;
	match_max_win_streak: number;
	solve_views: number;
};

export type RecapRival = {
	username: string;
	played: number;
	won: number;
};

export type RecapMatchStats = {
	matches_played: number;
	matches_won: number;
	matches_lost: number;
	best_win_streak?: number;
	elo_change?: number | null;
	rival?: RecapRival | null;
};
