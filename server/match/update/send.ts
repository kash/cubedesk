import {MatchUpdate} from '@/client/shared/match/types';
import {getSocketIO} from '@/server/match/init';
import {getMatchPlayersRoomName, getMatchSpectatorsRoomName} from '@/server/match/match';
import {DetailedClientInfo} from '@/server/match/util';
import {getVisibleMatch} from '@/server/models/match';
import {ServerToClientEvents} from '@/shared/match/socketio.types';
import {Match, SpectatorMatch} from '@/types/match';

export function emitMatchUpdate<T extends keyof ServerToClientEvents>(
	socketEvent: T,
	match: Pick<Match, 'id'>,
	...data: Parameters<ServerToClientEvents[T]>
) {
	const playersRoom = getMatchPlayersRoomName(match);
	const spectatorsRoom = getMatchSpectatorsRoomName(match);

	// Need to do this because of some data that can't be parsed naturally by socket.io
	const parsedData = data.map((d) => JSON.parse(JSON.stringify(d)));

	getSocketIO()
		.to(playersRoom)
		.emit(socketEvent, ...(parsedData as any));
	getSocketIO()
		.to(spectatorsRoom)
		.emit(socketEvent, ...(parsedData as any));
}

export function emitMatchStateUpdate(
	socketEvent: 'matchUpdated' | 'matchStarted',
	payload: MatchUpdate,
	players?: DetailedClientInfo[],
) {
	const {match} = payload;
	const spectatorMatch = getVisibleMatch(match);
	function send(room: string, snapshot: SpectatorMatch) {
		const data: MatchUpdate = JSON.parse(JSON.stringify({...payload, match: snapshot}));
		getSocketIO().to(room).emit(socketEvent, data);
	}

	if (players && spectatorMatch.participants.some((player) => player.has_pending_solve)) {
		for (const {client, user} of players) {
			send(client.id, getVisibleMatch(match, user.id));
		}
	} else {
		send(getMatchPlayersRoomName(match), {...spectatorMatch, link_code: match.link_code});
	}
	send(getMatchSpectatorsRoomName(match), spectatorMatch);
}
