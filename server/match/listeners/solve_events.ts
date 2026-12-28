import {getPrisma} from '@/server/database';
import {
	getParticipantMatch,
	getParticipantMatchRef,
	MatchPhase,
} from '@/server/match/authorization';
import {SocketClient} from '@/server/match/init';
import {getMatchPlayersRoomName} from '@/server/match/match';
import {onProtectedSocketEvent, socketIdSchema} from '@/server/match/socket_event';
import {getDeadline} from '@/server/match/update/player_activity';
import {emitMatchUpdate} from '@/server/match/update/send';
import {sendMatchUpdate} from '@/server/match/update/standings';
import {lockActiveMatch} from '@/server/models/match';
import {PublicUserAccount} from '@/types/user';
import {z} from 'zod';

export function listenForSolveEvents(client: SocketClient) {
	onProtectedSocketEvent(
		client,
		'playerStartedSolve',
		z.tuple([socketIdSchema, z.number(), z.number().int().nonnegative().optional()]),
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
					(round !== undefined && player.solves.length !== round) ||
					match.participants.some((p) => p.solves.length < player.solves.length)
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

	const matchSolveArgs = z.tuple([socketIdSchema, z.object({time: z.number()})]);
	onProtectedSocketEvent(client, 'playedDnfSolve', matchSolveArgs, updateSolve);
	onProtectedSocketEvent(client, 'playerPlusTwoSolve', matchSolveArgs, updateSolve);

	async function updateSolve(user: PublicUserAccount, matchId: string) {
		const match = await getParticipantMatch(user, matchId, [MatchPhase.Active]);
		if (!match || match.match_session.rated) return;

		const solve = match.participants.find((p) => p.user_id === user.id)?.solves.at(-1);
		if (solve) emitMatchUpdate('opponentSolveUpdated', match, user, {time: solve.time});
		await sendMatchUpdate(match);
	}
}
