import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {allowsGuests, playerFields} from '@/server/match/guest';
import {getSocketIO} from '@/server/match/init';
import {getMatchPlayersRoomName} from '@/server/match/match';
import {finishSearch} from '@/server/match/pair/search';
import {emitMatchStateUpdate} from '@/server/match/update/send';
import {sendMatchUpdateById} from '@/server/match/update/standings';
import {
	DetailedClientInfo,
	differentScramblers,
	getClientsInRoom,
	getMatchPlayerFromClient,
	joinRoom,
	leaveAllMatchRooms,
	leaveRoom,
	SocketType,
} from '@/server/match/util';
import {createMatch, startMatch} from '@/server/models/match';
import {lockMatchPlayers} from '@/server/models/match_participation';
import {logger} from '@/server/services/logger';
import {GameType, isMatchGuest} from '@/shared/match/consts';
import {GameOptionsInput, Match, MatchSession} from '@/types/match';

export async function pairPlayersInRoom(
	gameType: GameType,
	clientsInRoom: SocketType[],
	gameOptions: GameOptionsInput | null,
	options: {session?: MatchSession; match?: Match; lobbyIds?: string[]} = {},
): Promise<boolean> {
	const {match: existingMatch, lobbyIds} = options;
	const existingSession = options.session ?? existingMatch?.match_session;
	// Will return null if not enough users in the room
	const clientsToAddToMatch = await getClientsToAddToMatchFromRoom(
		gameType,
		clientsInRoom,
		existingSession,
	);

	if (
		!clientsToAddToMatch ||
		!clientsToAddToMatch.length ||
		clientsToAddToMatch.some((c) => !c)
	) {
		return false;
	}

	const eventType = existingSession?.game_options?.event_type ?? gameOptions?.event_type;
	if (differentScramblers(clientsToAddToMatch, eventType)) {
		return false;
	}

	const playerIds = clientsToAddToMatch.map(({user}) => user.id);
	const accountIds = playerIds.filter((id) => !isMatchGuest(id));
	if (
		accountIds.length !== playerIds.length &&
		(!existingSession ||
			!allowsGuests(existingSession) ||
			accountIds.length !== 1 ||
			accountIds[0] !== existingSession.created_by_id)
	)
		return false;

	const match = await getPrisma()
		.$transaction(async (tx) => {
			if (!(await lockMatchPlayers(tx, accountIds))) {
				return null;
			}

			if (lobbyIds) {
				const claimed = await tx.$queryRaw<{id: string}[]>`
					SELECT id FROM match_lobby WHERE id = ANY(${lobbyIds})
						AND ready AND ready_until > NOW() ORDER BY id FOR UPDATE
				`;
				if (claimed.length !== lobbyIds.length) return null;
			}
			let pairedMatch = existingMatch;
			if (pairedMatch) {
				if (!(await startMatch(tx, pairedMatch))) {
					return null;
				}
			} else {
				let session = existingSession;
				if (!session) {
					if (!gameOptions) {
						throw new Error(
							'gameOptions is required when creating a brand-new match session',
						);
					}
					session = await tx.matchSession.create({
						data: {
							match_type: gameType,
							rated: true,
							game_options: {create: {...gameOptions, game_type: gameType}},
						},
					});
				}
				pairedMatch = await createMatch(session, true, tx);
			}

			const matchId = pairedMatch.id;
			if (lobbyIds) {
				await finishSearch(tx, Prisma.sql`id = ANY(${lobbyIds})`, 'started', matchId);
			}
			await tx.matchParticipant.createMany({
				data: playerIds.map((userId) => ({match_id: matchId, ...playerFields(userId)})),
				skipDuplicates: true,
			});
			return pairedMatch;
		})
		.catch((error) => {
			logger.error('Could not pair players', {error});
			return null;
		});
	if (!match) {
		return false;
	}

	await joinMatchRoom(match, clientsToAddToMatch);
	if (lobbyIds) {
		for (const [index, client] of clientsInRoom.entries()) {
			getSocketIO().to(client.id).emit('lobbyUpdate', {
				status: 'started',
				lobbyId: lobbyIds[index],
				linkCode: match.link_code,
			});
		}
	}

	// Send out the match update
	const updatePayload = await sendMatchUpdateById(match.id);
	if (updatePayload && !updatePayload.match.ended_at) {
		emitMatchStateUpdate('matchStarted', updatePayload);
	}

	return true;
}

async function joinMatchRoom(match: Match, clientsToAddToMatch: DetailedClientInfo[]) {
	const matchRoomName = getMatchPlayersRoomName(match);
	const playerIds = new Set(clientsToAddToMatch.map(({user}) => user.id));

	for (const toAdd of clientsToAddToMatch) {
		const {client} = toAdd;

		leaveAllMatchRooms(client);
		joinRoom(client, matchRoomName);
	}

	for (const client of await getClientsInRoom(matchRoomName)) {
		const user = await getMatchPlayerFromClient(client);
		if (!user || !playerIds.has(user.id)) {
			leaveRoom(client, matchRoomName);
			if (client.data.guest) getSocketIO().to(client.id).emit('matchUnavailable');
		}
	}
}

// Looks through list of clients in the room and picks the ones that should be added to the match. If the list of users
// is less than the minimum number of players, then it will return null.
async function getClientsToAddToMatchFromRoom(
	gameType: GameType,
	clientsInRoom: SocketType[],
	matchSession?: MatchSession,
): Promise<null | DetailedClientInfo[]> {
	const minPlayers = matchSession?.min_players || 2;
	const maxPlayers = matchSession?.max_players || 2;

	if (clientsInRoom.length < minPlayers) {
		return null;
	}

	const clientsToAddToMatch: DetailedClientInfo[] = [];
	for (const client of clientsInRoom) {
		if (clientsToAddToMatch.length >= maxPlayers) {
			break;
		}

		const user = await getMatchPlayerFromClient(client);
		if (!user || clientsToAddToMatch.some((added) => added.user.id === user.id)) {
			continue;
		}

		clientsToAddToMatch.push({client, user});
	}

	if (!clientsToAddToMatch.length || clientsToAddToMatch.length < minPlayers) {
		return null;
	}

	return clientsToAddToMatch;
}
