import {getPrisma} from '@/server/database';
import {getParticipantMatchRef, MatchPhase} from '@/server/match/authorization';
import {SocketClient} from '@/server/match/init';
import {getMatchPlayersRoomName} from '@/server/match/match';
import {onProtectedSocketEvent, socketIdSchema} from '@/server/match/socket_event';
import {getDeadline, isCurrentRound} from '@/server/match/update/player_activity';
import {emitMatchUpdate} from '@/server/match/update/send';
import {lockActiveMatch} from '@/server/models/match';
import {z} from 'zod';

export function listenForSolveEvents(client: SocketClient) {
	onProtectedSocketEvent(
		client,
		'playerStartedSolve',
		z.tuple([socketIdSchema, z.number(), z.int().nonnegative()]),
		async (user, matchId, _startedAt, round) => {
			if (!client.rooms.has(getMatchPlayersRoomName({id: matchId}))) return;
			const startedAt = new Date();
			const shouldBroadcast = await getPrisma().$transaction(async (tx) => {
				const match = await lockActiveMatch(tx, matchId, user.id);
				const player = match?.participants.find((p) => p.user_id === user.id);
				if (
					!match ||
					!player ||
					player.lost ||
					player.disconnected_at ||
					!isCurrentRound(player, match.participants, round)
				)
					return false;
				const deadline = getDeadline(player, match.participants);
				if (deadline && deadline.at <= startedAt.getTime()) return false;
				if (!player.solve_started_at) {
					await tx.matchParticipant.update({
						where: {id: player.id},
						data: {solve_started_at: startedAt},
					});
				}
				return !match.match_session.rated;
			});
			if (shouldBroadcast)
				emitMatchUpdate('opponentStartedSolve', {id: matchId}, user, startedAt.getTime());
		},
	);

	onProtectedSocketEvent(
		client,
		'playerEndedSolve',
		z.tuple([socketIdSchema, z.number(), z.number()]),
		async (user, matchId, endedAtUnix, finalTimeMillis) => {
			const match = await getParticipantMatchRef(user, matchId, [MatchPhase.Active], {
				unratedOnly: true,
			});
			if (match)
				emitMatchUpdate('opponentEndedSolve', match, user, endedAtUnix, finalTimeMillis);
		},
	);
}
