import type {SocketClient} from '@/server/match/init';
import {getPrisma} from '@/server/database';
import {getPlayerPairsByGameType} from '@/server/match/pair/elo/elo_matching';
import {pairPlayersInRoom} from '@/server/match/pair/start_match';
import {getClientById} from '@/server/match/util';
import {getUserEloRatingByEventType} from '@/server/models/elo_rating';
import {getRecent333Median} from '@/server/models/solve';
import {logger} from '@/server/services/logger';
import {acquireRedisLock, createRedisKey, RedisNamespace} from '@/server/services/redis';
import {GameType} from '@/shared/match/consts';
import {GameOptionsInput} from '@/types/match';
import {PublicUserAccount} from '@/types/user';

const PAIRING_IN_PROGRESS_TTL_MS = 4000;
const pairingInProgressKey = createRedisKey(RedisNamespace.PLAY, 'pairing_in_progress');

export async function getQueueCooldown(userId: string) {
	const recent = await getPrisma().matchParticipant.findMany({
		where: {
			user_id: userId,
			abandoned: true,
			match: {
				aborted: true,
				ended_at: {gte: new Date(Date.now() - 5 * 60_000)},
				match_session: {rated: true},
				solves: {none: {}},
			},
		},
		orderBy: {match: {ended_at: 'desc'}},
		take: 2,
		select: {match: {select: {ended_at: true}}},
	});
	const latest = recent[0]?.match.ended_at;
	if (recent.length < 2 || !latest) return 0;
	return Math.max(0, Math.ceil((latest.getTime() + 30_000 - Date.now()) / 1000));
}

export async function joinLobby(
	client: SocketClient,
	user: PublicUserAccount,
	playerCount: number,
	gameOptions: GameOptionsInput,
) {
	const eventType = gameOptions?.event_type || '333';
	const gameType = gameOptions.game_type;
	const [{elo, games}, seconds] = await Promise.all([
		getUserEloRatingByEventType(user.id, eventType),
		gameType === GameType.HEAD_TO_HEAD && eventType === '333'
			? getRecent333Median(user.id).catch((error) => {
					logger.warn('Could not load recent 3x3 times for matchmaking', {error});
					return null;
				})
			: null,
	]);
	client.data.lobbyPace = seconds === null ? undefined : {seconds, games};

	const deleteTx = getPrisma().matchLobby.deleteMany({
		where: {
			user_id: user.id,
		},
	});

	const createTx = getPrisma().matchLobby.create({
		data: {
			user_id: user.id,
			client_id: client.id,
			event_type: eventType,
			game_type: gameType,
			player_count: playerCount,
			elo,
		},
	});

	const res = await getPrisma().$transaction([deleteTx, createTx]);
	return res[1];
}

export async function removeMatchLobbyRecordsByClientId(clientId: string) {
	return getPrisma().matchLobby.deleteMany({
		where: {
			client_id: clientId,
		},
	});
}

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
	const {pair, remove} = await getPlayerPairsByGameType(gameType, recs);

	const pairedIds = new Set(pair.flat().map((row) => row.id));
	const stale = remove.filter((row) => !pairedIds.has(row.id));
	if (stale.length) {
		await getPrisma().matchLobby.deleteMany({where: {id: {in: stale.map((row) => row.id)}}});
	}

	await Promise.allSettled(
		pair.map(async ([a, b]) => {
			const [first, second] = await Promise.all([
				getClientById(a.client_id),
				getClientById(b.client_id),
			]);
			if (!first || !second) return;
			await pairPlayersInRoom(
				gameType,
				[first, second],
				{
					event_type: '333',
					game_type: GameType.HEAD_TO_HEAD,
				},
				{lobbyIds: [a.id, b.id]},
			);
		}),
	);
	return pair;
}
