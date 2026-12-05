import {getMatchPhase, getParticipantMatchRef, MatchPhase} from '@/server/match/authorization';
import {SocketClient} from '@/server/match/init';
import {onProtectedSocketEvent, socketIdSchema} from '@/server/match/socket_event';
import {MatchCacher} from '@/server/match/update/match_cacher';
import {PlayerActivity} from '@/server/match/update/player_activity';
import {acquireRedisLock, createRedisKey, RedisNamespace} from '@/server/services/redis';
import {z} from 'zod';

const MATCH_ACTIVITY_PROCESSING_TTL_MS = 1000;

export function listenForHeartbeatEvent(client: SocketClient) {
	onProtectedSocketEvent(
		client,
		'matchHeartbeat',
		z.tuple([socketIdSchema]),
		async (user, matchId) => {
			const matchCacher = new MatchCacher(matchId);
			let match = await matchCacher.getCached();
			if (!match) {
				const matchRef = await getParticipantMatchRef(user, matchId, [MatchPhase.Active]);
				if (!matchRef) {
					return;
				}
				match = await matchCacher.fetchFromCache();
			}

			const isPlayer = match.players.some((player) => player.userId === user.id);
			if (!isPlayer || getMatchPhase(match.basicMatch) !== MatchPhase.Active) {
				return;
			}

			const matchActivityLock = createRedisKey(RedisNamespace.MATCH_ACTIVITY, match.matchId);
			const lock = await acquireRedisLock(
				matchActivityLock,
				MATCH_ACTIVITY_PROCESSING_TTL_MS,
			);
			if (!lock) {
				return;
			}

			const playerActivity = new PlayerActivity(match.matchId);
			await playerActivity.processConditionsForMatchForfeit();
		},
	);
}
