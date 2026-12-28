import {getPrisma} from '@/server/database';
import {getPlayerPairsByGameType} from '@/server/match/pair/elo/elo_matching';
import {cleanUpPairs, endSearch, offerMatch} from '@/server/match/pair/lobby';
import {acquireRedisLock, createRedisKey, RedisNamespace} from '@/server/services/redis';
import {MATCH_TYPES, MatchType} from '@/shared/match/consts';

const PAIRING_IN_PROGRESS_TTL_MS = 4000;
const pairingInProgressKey = createRedisKey(RedisNamespace.PLAY, 'pairing_in_progress');

async function fetchMatchLobbyRecords(gameType: MatchType, orderBy: string = 'created_at') {
	return getPrisma().matchLobby.findMany({
		where: {
			game_type: gameType,
		},
		orderBy: {
			[orderBy]: 'asc',
		},
	});
}

export async function matchPlayersInLobby() {
	const lock = await acquireRedisLock(pairingInProgressKey, PAIRING_IN_PROGRESS_TTL_MS);
	if (!lock) {
		return null;
	}

	const pairs = await Promise.all(
		MATCH_TYPES.map(async (type) => [type, await matchPlayersByGameType(type)] as const),
	);
	return Object.fromEntries(pairs);
}

async function matchPlayersByGameType(gameType: MatchType) {
	const recs = await fetchMatchLobbyRecords(gameType);
	await cleanUpPairs(recs.filter((row) => row.pair_id));
	const {pair, remove} = await getPlayerPairsByGameType(
		gameType,
		recs.filter((row) => !row.pair_id),
	);
	const pairedIds = new Set(pair.flat().map((row) => row.id));
	await endSearch(remove.filter((row) => !pairedIds.has(row.id)));
	await Promise.all(pair.map(([a, b]) => offerMatch(a, b)));
	return pair;
}
