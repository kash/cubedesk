import {MatchConst} from '@/client/shared/match/consts';
import {getPrisma} from '@/server/database';
import {getMatchTypeByMatch} from '@/server/match/init';
import {getRematchRoomName} from '@/server/match/match';
import {pairPlayersInRoom} from '@/server/match/pair/start_match';
import {getClientsInRoom, getMatchPlayerFromClient, SocketType} from '@/server/match/util';
import {logger} from '@/server/services/logger';
import {acquireRedisLock, createRedisKey, RedisNamespace} from '@/server/services/redis';
import {FullMatch} from '@/types/match';

export async function rematchPlayers(match: FullMatch) {
	const playerIds = new Set(match.participants.map((participant) => participant.user_id));
	const clientsInRoom = await getClientsInRoom(getRematchRoomName(match));

	const clientsByUserId = new Map<string, SocketType>();
	for (const client of clientsInRoom) {
		const user = await getMatchPlayerFromClient(client);
		if (user && playerIds.has(user.id) && !clientsByUserId.has(user.id)) {
			clientsByUserId.set(user.id, client);
		}
	}

	const everyoneReady = playerIds.size >= 2 && clientsByUserId.size === playerIds.size;
	if (playerIds.size === 2 && clientsByUserId.size > 0) {
		const field = everyoneReady ? 'rematch_accepted_at' : 'rematch_requested_at';
		void getPrisma()
			.match.updateMany({
				where: {id: match.id, [field]: null},
				data: {[field]: new Date()},
			})
			.catch((error) => logger.warn('Could not record rematch interest', {error}));
	}
	if (!everyoneReady) {
		return false;
	}

	const rematchKey = createRedisKey(RedisNamespace.PLAY, `rematch_${match.id}`);
	if (!(await acquireRedisLock(rematchKey, MatchConst.REMATCH_TIMEOUT_SEC * 1000))) {
		return false;
	}

	const matchType = getMatchTypeByMatch(match);
	return pairPlayersInRoom(
		matchType.params().eventName,
		Array.from(clientsByUserId.values()),
		null,
		{session: match.match_session},
	);
}
