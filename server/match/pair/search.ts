import {MatchLobby, Prisma} from '@/generated/prisma/client';
import {MAX_TIME_IN_LOBBY_MS} from '@/server/match/pair/elo/elo_matching';
import {LobbyEndReason} from '@/shared/match/socketio.types';

export function finishSearch(
	db: Prisma.TransactionClient,
	where: Prisma.Sql,
	reason: LobbyEndReason | 'started' | 'disconnected',
	matchId: string | null = null,
) {
	const now = new Date();
	const expiry = new Date(now.getTime() - MAX_TIME_IN_LOBBY_MS);
	return db.$queryRaw<MatchLobby[]>`
		WITH removed AS (
			DELETE FROM match_lobby WHERE ${where} RETURNING *
		), saved AS (
			INSERT INTO match_search (id, user_id, created_at, offered_at, ready, ended_at, outcome, match_id)
			SELECT id, user_id, created_at, offered_at, ready, ${now},
				CASE
					WHEN ${reason} IN ('cancelled', 'expired') AND pair_id IS NULL
						AND created_at <= ${expiry} THEN 'expired'
					WHEN ${reason} = 'expired' THEN 'disconnected'
					WHEN ${reason} = 'cancelled' AND ready_until <= ${now} THEN 'timeout'
					ELSE ${reason}
				END, ${matchId}
			FROM removed
		)
		SELECT * FROM removed
	`;
}
