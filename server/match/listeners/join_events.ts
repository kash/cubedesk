import {getParticipantMatch, MatchPhase} from '@/server/match/authorization';
import {SocketClient} from '@/server/match/init';
import {getMatchSpectatorsRoomName, getRematchRoomName} from '@/server/match/match';
import {matchPlayersInCustomMatch} from '@/server/match/pair/custom_match';
import {joinLobby, leaveLobby, markLobbyReady} from '@/server/match/pair/lobby';
import {rematchPlayers} from '@/server/match/pair/rematch';
import {
	onProtectedSocketEvent,
	onSocketEvent,
	runSocketHandler,
	socketIdSchema,
} from '@/server/match/socket_event';
import {sendMatchUpdateById} from '@/server/match/update/standings';
import {joinRoom, leaveRoom} from '@/server/match/util';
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
	onProtectedSocketEvent(client, 'playerReadyForMatch', idArgs, (_, lobbyId) =>
		markLobbyReady(client, lobbyId),
	);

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

	onProtectedSocketEvent(
		client,
		'playerJoinedMatchByLinkCode',
		idArgs,
		async (user, linkCode) => {
			if (!(await allowRequest('matchLookup', getClientIp(client.request), user.id))) return;
			const match = await getMatchByLinkCode(linkCode);
			if (!match) {
				return;
			}

			await matchPlayersInCustomMatch(client, user, match);
		},
	);

	onProtectedSocketEvent(client, 'playerJoinedRematchQueue', idArgs, async (user, matchId) => {
		const match = await getParticipantMatch(user, matchId, [MatchPhase.Ended]);
		if (!match) {
			return;
		}

		joinRoom(client, getRematchRoomName(match));
		if (!(await rematchPlayers(match))) await sendMatchUpdateById(match.id);
	});

	onProtectedSocketEvent(client, 'playerLeftRematchQueue', idArgs, async (_user, matchId) => {
		const room = getRematchRoomName({id: matchId});
		if (!client.rooms.has(room)) return;
		leaveRoom(client, room);
		await sendMatchUpdateById(matchId);
	});
}
