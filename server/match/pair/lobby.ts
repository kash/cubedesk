import {MatchRoom} from '@/client/shared/match/events';
import {MatchLobby, Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {getSocketIO, SocketClient} from '@/server/match/init';
import {getLobbyRoomName} from '@/server/match/match';
import {MAX_TIME_IN_LOBBY_MS} from '@/server/match/pair/elo/elo_matching';
import {finishSearch} from '@/server/match/pair/search';
import {pairPlayersInRoom} from '@/server/match/pair/start_match';
import {getClientById, getUserFromClient} from '@/server/match/util';
import {getUserEloRatingByEventType} from '@/server/models/elo_rating';
import {getRecent333Median} from '@/server/models/solve';
import {logger} from '@/server/services/logger';
import {GameType} from '@/shared/match/consts';
import {LobbyEndReason} from '@/shared/match/socketio.types';
import {MatchLobby as LobbyEntry} from '@/types/match';
import {randomUUID} from 'node:crypto';

const READY_WINDOW_MS = 45_000;
const lobbyRoom = getLobbyRoomName(GameType.HEAD_TO_HEAD, MatchRoom.LOBBY);

function notifyEnded(rows: LobbyEntry[], reason: LobbyEndReason) {
	for (const row of rows) {
		getSocketIO()
			.to(row.client_id)
			.emit('lobbyUpdate', {lobbyId: row.id, status: 'ended', reason});
	}
}

async function getQueueCooldown(userId: string) {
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

export async function joinLobby(client: SocketClient, requestId: string) {
	const user = await getUserFromClient(client);
	if (!user || !client.connected) return;

	const cooldown = await getQueueCooldown(user.id);
	if (cooldown) {
		client.emit('lobbyUpdate', {status: 'cooldown', requestId, remainingMs: cooldown * 1000});
		return;
	}

	const [{elo, games}, seconds] = await Promise.all([
		getUserEloRatingByEventType(user.id, '333'),
		getRecent333Median(user.id).catch((error) => {
			logger.warn('Could not load recent 3x3 times for matchmaking', {error});
			return null;
		}),
	]);
	client.data.lobbyPace = seconds === null ? undefined : {seconds, games};
	await client.join(lobbyRoom);
	const {previous, entry} = await getPrisma().$transaction(async (tx) => {
		await tx.$queryRaw`SELECT id FROM user_account WHERE id = ${user.id} FOR UPDATE`;
		const previous = await finishSearch(tx, Prisma.sql`user_id = ${user.id}`, 'replaced');
		const entry = await tx.matchLobby.create({
			data: {
				user_id: user.id,
				client_id: client.id,
				event_type: '333',
				game_type: GameType.HEAD_TO_HEAD,
				player_count: 2,
				elo,
			},
		});
		return {previous, entry};
	});

	client.emit('lobbyUpdate', {
		status: 'searching',
		requestId,
		lobbyId: entry.id,
		remainingMs: entry.created_at.getTime() + MAX_TIME_IN_LOBBY_MS - Date.now(),
	});
	await releasePlayers(previous, 'replaced');
}

export async function leaveLobby(client: SocketClient) {
	await client.leave(lobbyRoom);
	const removed = await finishSearch(
		getPrisma(),
		Prisma.sql`client_id = ${client.id}`,
		client.connected ? 'cancelled' : 'disconnected',
	);
	await releasePlayers(removed, 'cancelled');
}

async function releasePlayers(removed: MatchLobby[], reason: LobbyEndReason) {
	notifyEnded(removed, reason);
	for (const row of removed) {
		if (row.pair_id) await closePair(row.pair_id, 'opponentLeft');
	}
}

export async function endSearch(rows: LobbyEntry[]) {
	if (!rows.length) return;
	const expired = await finishSearch(
		getPrisma(),
		Prisma.sql`id = ANY(${rows.map((row) => row.id)}) AND pair_id IS NULL`,
		'expired',
	);
	notifyEnded(expired, 'expired');
}

async function closePair(pairId: string, reason: LobbyEndReason) {
	const entries = await finishSearch(getPrisma(), Prisma.sql`pair_id = ${pairId}`, reason);
	notifyEnded(entries, reason);
}

export async function cleanUpPairs(rows: MatchLobby[]) {
	const pairs = Map.groupBy(rows, (row) => row.pair_id);
	await Promise.all(
		Array.from(pairs, async ([id, entries]) => {
			if (!id) return;
			if (entries.length !== 2) {
				await closePair(id, 'opponentLeft');
			} else if (!entries[0].ready_until || entries[0].ready_until.getTime() <= Date.now()) {
				await closePair(id, 'timeout');
			}
		}),
	);
}

export async function offerMatch(a: LobbyEntry, b: LobbyEntry) {
	const pairId = randomUUID();
	const offeredAt = new Date();
	const deadline = offeredAt.getTime() + READY_WINDOW_MS;
	const entries = await getPrisma().matchLobby.updateManyAndReturn({
		where: {
			id: {in: [a.id, b.id]},
			pair_id: null,
			created_at: {gt: new Date(Date.now() - MAX_TIME_IN_LOBBY_MS)},
		},
		data: {pair_id: pairId, offered_at: offeredAt, ready_until: new Date(deadline)},
		include: {user: {select: {username: true}}},
	});
	if (entries.length !== 2) {
		await closePair(pairId, 'opponentLeft');
		return;
	}

	for (const [index, entry] of entries.entries()) {
		getSocketIO()
			.to(entry.client_id)
			.emit('lobbyUpdate', {
				lobbyId: entry.id,
				status: 'found',
				opponent: entries[1 - index].user.username ?? 'Player',
				remainingMs: deadline - Date.now(),
			});
	}
}

export async function markLobbyReady(client: SocketClient, lobbyId: string) {
	const [entry] = await getPrisma().matchLobby.updateManyAndReturn({
		where: {
			id: lobbyId,
			client_id: client.id,
			ready: false,
			ready_until: {gt: new Date()},
		},
		data: {ready: true},
	});
	if (!entry?.pair_id) return;

	const entries = await getPrisma().matchLobby.findMany({where: {pair_id: entry.pair_id}});
	if (entries.length !== 2 || !entries.every((row) => row.ready)) return;

	const [first, second] = await Promise.all(entries.map((row) => getClientById(row.client_id)));
	if (!first || !second) {
		await closePair(entry.pair_id, 'opponentLeft');
		return;
	}
	const started = await pairPlayersInRoom(
		GameType.HEAD_TO_HEAD,
		[first, second],
		{event_type: '333', game_type: GameType.HEAD_TO_HEAD},
		{lobbyIds: entries.map((row) => row.id)},
	);
	if (!started) await closePair(entry.pair_id, 'failed');
}
