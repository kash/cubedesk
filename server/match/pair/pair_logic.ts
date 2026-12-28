import {getPrisma} from '@/server/database';
import {getPlayerPairsByGameType} from '@/server/match/pair/elo/elo_matching';
import {cleanUpPairs, endSearch, offerMatch} from '@/server/match/pair/lobby';
import {acquireRedisLock, createRedisKey, RedisNamespace} from '@/server/services/redis';
import {GameType} from '@/shared/match/consts';

const PAIRING_IN_PROGRESS_TTL_MS = 4000;
const pairingInProgressKey = createRedisKey(RedisNamespace.PLAY, 'pairing_in_progress');

async function fetchMatchLobbyRecords(gameType: GameType, orderBy: string = 'created_at') {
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
	const gameTypes = Object.keys(GameType);

	const lock = await acquireRedisLock(pairingInProgressKey, PAIRING_IN_PROGRESS_TTL_MS);
	if (!lock) {
		return null;
	}

	const matchPromises: ReturnType<typeof matchPlayersByGameType>[] = [];

	for (const gameType of gameTypes) {
		matchPromises.push(matchPlayersByGameType(gameType as GameType));
	}

	const res = await Promise.all(matchPromises);

	const output = {};
	for (let i = 0; i < res.length; i++) {
		const gtRes = res[i];
		const gtName = gameTypes[i];
		output[gtName] = gtRes;
	}

	return output;
}

async function matchPlayersByGameType(gameType: GameType) {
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
