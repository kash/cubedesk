import {getParticipantMatch, MatchPhase} from '@/server/match/authorization';
import {canJoinAsGuest, guestCookie, guestPlayer, guestPlayerId} from '@/server/match/guest';
import {SocketClient} from '@/server/match/init';
import {getMatchSpectatorsRoomName, getRematchRoomName} from '@/server/match/match';
import {matchPlayersInCustomMatch} from '@/server/match/pair/custom_match';
import {joinLobby, leaveLobby, markLobbyReady} from '@/server/match/pair/lobby';
import {rematchPlayers} from '@/server/match/pair/rematch';
import {
	onPlayerEvent,
	onSocketEvent,
	runSocketHandler,
	socketIdSchema,
} from '@/server/match/socket_event';
import {sendMatchUpdateById} from '@/server/match/update/standings';
import {getUserFromClient, joinRoom, leaveRoom} from '@/server/match/util';
import {getMatchByLinkCode, getMatchBySpectateCode} from '@/server/models/match';
import {allowRequest} from '@/server/services/rate_limit';
import {getClientIp} from '@/server/util/client_ip';
import {z} from 'zod';

const idArgs = z.tuple([socketIdSchema]);

export function listenForJoinEvents(client: SocketClient) {
	let lobbyAction = Promise.resolve();
	let joined = false;
	function queueLeave() {
		if (!joined) return;
		joined = false;
		lobbyAction = lobbyAction.then(() =>
			runSocketHandler(client, 'playerLeftLobby', () => leaveLobby(client)),
		);
	}

	onSocketEvent(client, 'playerJoinedLobby', idArgs, (requestId) => {
		joined = true;
		lobbyAction = lobbyAction.then(() =>
			runSocketHandler(client, 'playerJoinedLobby', () => joinLobby(client, requestId)),
		);
	});
	onSocketEvent(client, 'playerLeftLobby', z.tuple([]), queueLeave);
	client.once('disconnect', queueLeave);
	onSocketEvent(client, 'playerReadyForMatch', idArgs, async (lobbyId) => {
		if (await getUserFromClient(client)) await markLobbyReady(client, lobbyId);
	});

	onSocketEvent(client, 'playerJoinedSpectateMode', idArgs, async (spectateCode) => {
		if (!(await allowRequest('matchLookup', getClientIp(client.request)))) return;
		const match = await getMatchBySpectateCode(spectateCode);

		if (!match) {
			return;
		}

		const spectateRoom = getMatchSpectatorsRoomName(match);
		joinRoom(client, spectateRoom);
		await sendMatchUpdateById(match.id);
	});

	onSocketEvent(client, 'playerJoinedMatchByLinkCode', idArgs, async (linkCode) => {
		const user = await getUserFromClient(client);
		if (!(await allowRequest('matchLookup', getClientIp(client.request), user?.id))) return;
		const match = await getMatchByLinkCode(linkCode);
		if (!match) return;
		if (user) return matchPlayersInCustomMatch(client, user, match);

		const token = client.handshake.headers.cookie
			?.split(/;\s*/)
			.find((cookie) => cookie.startsWith(guestCookie + '='))
			?.slice(guestCookie.length + 1);
		const id = guestPlayerId(token, match.match_session_id);
		if (
			client.data.session ||
			!id ||
			!canJoinAsGuest(match, id) ||
			(client.data.guest && client.data.guest.id !== id)
		) {
			client.emit('matchUnavailable');
			return;
		}
		client.data.guest = guestPlayer(id, match.created_at);
		await matchPlayersInCustomMatch(client, client.data.guest, match);
	});

	onPlayerEvent(client, 'playerJoinedRematchQueue', idArgs, async (user, matchId) => {
		const match = await getParticipantMatch(user, matchId, [MatchPhase.Ended]);
		if (!match) {
			return;
		}

		joinRoom(client, getRematchRoomName(match));
		if (!(await rematchPlayers(match))) await sendMatchUpdateById(match.id);
	});

	onPlayerEvent(client, 'playerLeftRematchQueue', idArgs, async (_user, matchId) => {
		const room = getRematchRoomName({id: matchId});
		if (!client.rooms.has(room)) return;
		leaveRoom(client, room);
		await sendMatchUpdateById(matchId);
	});
}
