import type {SocketClient} from '@/server/match/init';
import type {SessionClaims} from '@/server/models/auth_session';
import type {PublicUserAccount} from '@/types/user';
import {getPrisma} from '@/server/database';
import {verifySessionToken} from '@/server/util/auth';

export type LobbyPace = {seconds: number; games: number};

export type SocketData = {
	session?: SessionClaims | null;
	user?: PublicUserAccount;
	guest?: PublicUserAccount;
	lobbyPace?: LobbyPace;
};

const roomPrefix = 'auth:';
export const sessionRoom = (sessionId: string) => `${roomPrefix}session:${sessionId}`;
export const userRoom = (userId: string) => `${roomPrefix}user:${userId}`;
export const isSessionRoom = (room: string) => room.startsWith(roomPrefix);

export async function getActiveSocketSession(client: {data: SocketData}) {
	const {session} = client.data;
	if (!session || session.expiresAt <= Date.now()) {
		return null;
	}

	return getPrisma().authSession.findUnique({
		where: {id: session.id, user_id: session.user_id, expires_at: {gt: new Date()}},
	});
}

export async function authenticateSocket(client: SocketClient, next: (err?: Error) => void) {
	const token = client.handshake.headers.cookie?.match(/(?:^|;\s*)session=([^;]*)/)?.[1];
	if (!token) {
		return next();
	}

	client.data.session = verifySessionToken(token);
	try {
		if (await getActiveSocketSession(client)) {
			return next();
		}
	} catch {
		return next(new Error('Unable to verify session'));
	}
	next(new Error('Invalid session'));
}

export function bindSessionRooms(client: SocketClient) {
	const {session} = client.data;
	if (!session) {
		return;
	}

	client.join([sessionRoom(session.id), userRoom(session.user_id)]);
	const timer = setTimeout(() => client.disconnect(true), session.expiresAt - Date.now());
	client.once('disconnect', () => clearTimeout(timer));
}
