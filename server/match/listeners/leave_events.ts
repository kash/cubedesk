import {MatchConst} from '@/client/shared/match/consts';
import {getPrisma} from '@/server/database';
import {SocketClient} from '@/server/match/init';
import {getMatchIdFromPlayersRoom, getMatchPlayersRoomName} from '@/server/match/match';
import {onPlayerEvent, runSocketHandler, socketIdSchema} from '@/server/match/socket_event';
import {RECONNECT_MS} from '@/server/match/update/player_activity';
import {resignMatch} from '@/server/match/update/resign';
import {emitMatchUpdate} from '@/server/match/update/send';
import {sendMatchUpdateById} from '@/server/match/update/standings';
import {getClientRooms, getClientsInRoom, leaveRoom} from '@/server/match/util';
import {lockActiveMatch} from '@/server/models/match';
import {PublicUserAccount} from '@/types/user';
import {z} from 'zod';

const matchIdArgs = z.tuple([socketIdSchema]);

export function listenForLeaveEvents(client: SocketClient) {
	onPlayerEvent(client, 'playerResignedMatch', matchIdArgs, (user, matchId) =>
		resignMatch(matchId, user.id, 'RESIGNATION'),
	);

	onPlayerEvent(client, 'playerAbortedMatch', matchIdArgs, (user, matchId) =>
		resignMatch(matchId, user.id, 'ABORT'),
	);

	onPlayerEvent(client, 'playerLeftGame', matchIdArgs, async (user, matchId) => {
		const room = getMatchPlayersRoomName({id: matchId});
		if (!client.rooms.has(room)) return;
		leaveRoom(client, room);
		await leaveMatch(user, matchId);
	});

	client.on('disconnecting', () => {
		const user = client.data.user ?? client.data.guest;
		if (!user) return;
		for (const room of getClientRooms(client)) {
			const matchId = getMatchIdFromPlayersRoom(room);
			if (matchId)
				void runSocketHandler(client, 'disconnecting', () => leaveMatch(user, matchId));
			if (room.startsWith(MatchConst.REMATCH_ROOM_PREFIX)) {
				void runSocketHandler(client, 'disconnecting', () =>
					sendMatchUpdateById(room.slice(MatchConst.REMATCH_ROOM_PREFIX.length)),
				);
			}
		}
	});

	async function leaveMatch(user: PublicUserAccount, matchId: string) {
		const left = await getPrisma().$transaction(async (tx) => {
			const match = await lockActiveMatch(tx, matchId, user.id);
			if (!match) return false;
			const clients = await getClientsInRoom(getMatchPlayersRoomName(match));
			if (
				clients.some(
					(other) => (other.data.session?.user_id ?? other.data.guest?.id) === user.id,
				)
			)
				return false;
			const player = match.participants.find((p) => p.user_id === user.id);
			if (!player) return false;
			const result = await tx.matchParticipant.updateMany({
				where: {id: player.id, disconnected_at: null, lost: false},
				data: {disconnected_at: new Date()},
			});
			return result.count > 0;
		});
		if (!left) return;

		const seconds = RECONNECT_MS / 1000;
		emitMatchUpdate('opponentLeftMatch', {id: matchId}, user, seconds);
		setTimeout(() => {
			void runSocketHandler(client, 'disconnecting', () =>
				resignMatch(matchId, user.id, 'DISCONNECT'),
			);
		}, RECONNECT_MS);
		await sendMatchUpdateById(matchId);
	}
}
