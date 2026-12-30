import type {MatchEndReason, Prisma} from '@/generated/prisma/client';
import {calculateNewElo} from '@/server/match/pair/elo/calc_elo';
import {createEloLog} from '@/server/models/elo_log';
import {incrementGameCountForEventType, updateEloRating} from '@/server/models/elo_rating';
import {isMatchGuest} from '@/shared/match/consts';
import {FullMatch} from '@/types/match';

export async function updateMatchWithWinner(
	tx: Prisma.TransactionClient,
	match: FullMatch,
	winnerId: string,
	endReason: MatchEndReason,
): Promise<boolean> {
	const {count} = await tx.match.updateMany({
		where: {id: match.id, ended_at: null},
		data: {
			ended_at: new Date(),
			...(isMatchGuest(winnerId) ? {guest_winner_id: winnerId} : {winner_id: winnerId}),
			end_reason: endReason,
		},
	});
	if (count !== 1) return false;

	const parts = match.participants;
	if (
		!match.match_session.rated ||
		parts.some((part) => isMatchGuest(part.user_id)) ||
		parts.length !== 2 ||
		!parts.some((part) => part.solves.length)
	) {
		return true;
	}

	const loserId = parts[0].user_id === winnerId ? parts[1].user_id : parts[0].user_id;
	const eventType = match.match_session.game_options.event_type;
	const [firstId, secondId] = [winnerId, loserId].sort();
	const first = await incrementGameCountForEventType(tx, firstId, eventType);
	const second = await incrementGameCountForEventType(tx, secondId, eventType);
	const [winner, loser] = firstId === winnerId ? [first, second] : [second, first];
	const {winnerNewElo, winnerEloChange, loserEloChange, loserNewElo} = calculateNewElo(
		eventType,
		winner,
		loser,
	);

	await updateEloRating(tx, winnerId, eventType, winnerNewElo);
	await updateEloRating(tx, loserId, eventType, loserNewElo);
	await createEloLog(tx, {
		player_id: winnerId,
		opponent_id: loserId,
		elo_change: winnerEloChange,
		event_type: eventType,
		match_id: match.id,
		player_new_game_count: winner.games,
		player_new_elo_rating: winnerNewElo,
		opponent_new_game_count: loser.games,
		opponent_new_elo_rating: loserNewElo,
	});
	await createEloLog(tx, {
		player_id: loserId,
		opponent_id: winnerId,
		elo_change: loserEloChange,
		event_type: eventType,
		match_id: match.id,
		player_new_game_count: loser.games,
		player_new_elo_rating: loserNewElo,
		opponent_new_game_count: winner.games,
		opponent_new_elo_rating: winnerNewElo,
	});
	return true;
}
