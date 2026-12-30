import {MatchConst} from '@/client/shared/match/consts';
import {getSocketIO} from '@/server/match/init';
import {getActiveSocketSession, isSessionRoom, SocketData} from '@/server/match/session';
import {getOrCreateUserProfile} from '@/server/models/profile';
import {getUserById} from '@/server/models/user_account';
import {PublicUserAccount} from '@/types/user';
import {DefaultEventsMap, RemoteSocket, Socket} from 'socket.io';

export type SocketType =
	| Socket<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, SocketData>
	| RemoteSocket<DefaultEventsMap, SocketData>;

export function getBasicUser(user: PublicUserAccount): PublicUserAccount {
	const {
		id,
		admin,
		last_solve_at,
		username,
		banned_forever,
		banned_until,
		created_at,
		verified,
		badges,
	} = user;
	const profile = user.profile;
	if (!profile) {
		return user;
	}

	const {id: profileId, pfp_image, top_solves, top_averages} = profile;

	return {
		id,
		username,
		admin,
		banned_forever,
		last_solve_at,
		banned_until,
		created_at,
		verified,
		badges,
		profile: {
			id: profileId,
			user_id: id,
			pfp_image,
			top_solves,
			top_averages,
			created_at: user.created_at,
		},
	};
}

export type DetailedClientInfo = {
	client: SocketType;
	user: PublicUserAccount;
};

export async function getClientById(id: string): Promise<SocketType | null> {
	const clients = await getSocketIO().in(id).fetchSockets();

	if (!clients || !clients.length) {
		return null;
	}

	return clients.at(0) ?? null;
}

export async function getDetailedClientInfo(client: SocketType): Promise<DetailedClientInfo> {
	const user = await getMatchPlayerFromClient(client);
	if (!user) {
		throw new Error(`No user found for client ${client.id}`);
	}

	return {
		client,
		user,
	};
}

export async function getClientsInRoom(room: string) {
	return getSocketIO().in(room).fetchSockets();
}

export function joinRoom(client: SocketType, room: string) {
	getSocketIO().in(client.id).socketsJoin(room);
	client.join(room);
}

export function leaveRoom(client: SocketType, room: string) {
	getSocketIO().in(client.id).socketsLeave(room);
	client.leave(room);
}

export async function getMatchPlayerFromClient(client: SocketType) {
	return client.data.guest ?? getUserFromClient(client);
}

export async function getUserFromClient(client: SocketType): Promise<PublicUserAccount | null> {
	if (!client) {
		return null;
	}

	const session = await getActiveSocketSession(client);
	if (!session) {
		if (client.data.session) {
			client.disconnect(true);
		}
		return null;
	}

	if (client.data.user) {
		return client.data.user;
	}

	const user = await getUserById(session.user_id);
	if (!user) {
		return null;
	}

	const profile = await getOrCreateUserProfile(user);
	const basicUser = getBasicUser({...user, profile});
	client.data.user = basicUser;
	return basicUser;
}

function scrambleVersion(client: SocketType, eventType?: string) {
	const version = client.handshake.auth?.scrambleVersion ?? 1;
	if (!eventType) return 1;
	if (version >= 3 && ['333', '333oh', '333mirror', '333bl', '444'].includes(eventType)) {
		return 3;
	}
	if (version >= 2 && ['222', '222oh', '444', 'skewb', 'pyram', 'sq1'].includes(eventType)) {
		return 2;
	}
	return 1;
}

export async function getLobbyPlayers(room: string) {
	const clients = await getClientsInRoom(room);
	return new Map(
		clients.map((client) => [
			client.id,
			{scrambleVersion: scrambleVersion(client, '333'), pace: client.data.lobbyPace},
		]),
	);
}

export function differentScramblers(players: DetailedClientInfo[], eventType?: string) {
	const versions = players.map(({client}) => scrambleVersion(client, eventType));
	return new Set(versions).size > 1;
}

export async function getUsersInRoom(room: string) {
	return (await getPlayersInRoom(room)).map(({user}) => user);
}

export async function getPlayersInRoom(room: string) {
	const players: DetailedClientInfo[] = [];
	const clientsInRoom = await getClientsInRoom(room);
	for (const client of clientsInRoom) {
		try {
			players.push(await getDetailedClientInfo(client));
		} catch {
			// skip clients without a resolvable user
		}
	}

	return players;
}

export function leaveAllMatchRooms(c: SocketType) {
	const rooms = getClientRooms(c);

	for (const room of rooms) {
		if (
			room.startsWith(MatchConst.REMATCH_ROOM_PREFIX) ||
			room.startsWith(MatchConst.PLAYERS_ROOM_PREFIX) ||
			room.startsWith(MatchConst.SPECTATE_LINK_CODE_PREFIX) ||
			room.startsWith(MatchConst.LOBBY_ROOM_PREFIX)
		) {
			leaveRoom(c, room);
		}
	}
}

export function leaveAllRooms(c: Socket) {
	const rooms = Array.from(c.rooms);

	for (const room of rooms) {
		if (!isSessionRoom(room)) {
			leaveRoom(c, room);
		}
	}
}

export async function getRoomSize(room: string) {
	const clientsInRoom = await getClientsInRoom(room);
	return clientsInRoom.length;
}

export function isClientInRoom(client: Socket, room: string) {
	return getClientRooms(client).includes(room);
}

export function getAllRooms() {
	return getSocketIO().sockets.adapter.rooms;
}

// All the rooms a client is in
export function getClientRooms(client: SocketType): string[] {
	if (!client || !client.rooms) {
		return [];
	}

	return Array.from(client.rooms);
}

// Returns true if a user exists in a room
export async function userExistsInRoom(user: PublicUserAccount, room: string): Promise<boolean> {
	const usersInRoom = await getUsersInRoom(room);
	return usersInRoom.some((u) => u.id === user.id);
}
