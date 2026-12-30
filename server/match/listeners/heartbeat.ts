import {getPrisma} from '@/server/database';
import {SocketClient} from '@/server/match/init';
import {getMatchPlayersRoomName} from '@/server/match/match';
import {onPlayerEvent, socketIdSchema} from '@/server/match/socket_event';
import {getDeadline} from '@/server/match/update/player_activity';
import {resignMatch} from '@/server/match/update/resign';
import {emitMatchUpdate} from '@/server/match/update/send';
import {getMatchById} from '@/server/models/match';
import {createRedisKey, getRedisPubClient, RedisNamespace} from '@/server/services/redis';
import {z} from 'zod';

export function listenForHeartbeatEvent(client: SocketClient) {
	onPlayerEvent(client, 'matchHeartbeat', z.tuple([socketIdSchema]), async (user, matchId) => {
		if (!client.rooms.has(getMatchPlayersRoomName({id: matchId}))) return;
		const redis = getRedisPubClient();
		const {key} = createRedisKey(RedisNamespace.MATCH_ACTIVITY, matchId);
		if (!(await redis.set(key, '1', 'EX', 4, 'NX'))) return;

		const participants = await getPrisma().matchParticipant.findMany({
			where: {match_id: matchId, match: {ended_at: null, started_at: {not: null}}},
			select: {
				user_id: true,
				guest_id: true,
				guest_solves: {select: {created_at: true}, orderBy: {round: 'asc'}},
				lost: true,
				solve_started_at: true,
				disconnected_at: true,
				solves: {select: {created_at: true}, orderBy: {created_at: 'asc'}},
			},
		});
		const players = participants.flatMap((participant) => {
			const id = participant.user_id ?? participant.guest_id;
			if (!id) return [];
			return [
				{
					...participant,
					user_id: id,
					solves: participant.guest_id ? participant.guest_solves : participant.solves,
				},
			];
		});
		if (!players.some((p) => p.user_id === user.id)) return;

		for (const player of players) {
			const deadline = getDeadline(player, players);
			if (!deadline) continue;
			const remaining = Math.ceil((deadline.at - Date.now()) / 1000);
			if (remaining <= 0) {
				await resignMatch(matchId, player.user_id, deadline.reason);
				return;
			}
			if (deadline.reason === 'DISCONNECT' || remaining > 25) continue;
			if (!(await redis.set(`${key}:${player.user_id}:${deadline.at}`, '1', 'EX', 30, 'NX')))
				continue;
			const match = await getMatchById(matchId);
			const target = match?.participants.find((p) => p.user_id === player.user_id);
			if (!match || match.ended_at || !target) return;
			const event =
				deadline.reason === 'INACTIVITY'
					? 'inactivityBeforeSolveStartsWarning'
					: 'solveTakingTooLongWarning';
			emitMatchUpdate(event, match, target.user, remaining);
		}
	});
}
