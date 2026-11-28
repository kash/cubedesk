import {MatchUpdate} from '@/client/shared/match/types';
import {getSocketIO} from '@/server/match/init';
import {getMatchPlayersRoomName, getMatchSpectatorsRoomName} from '@/server/match/match';
import {ServerToClientEvents} from '@/shared/match/socketio.types';
import {Match} from '@/types/match';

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
	match: Pick<Match, 'id'>,
	payload: MatchUpdate,
) {
	const {link_code: _linkCode, ...spectatorMatch} = payload.match;
	const playerPayload: MatchUpdate = JSON.parse(JSON.stringify(payload));
	const spectatorPayload: MatchUpdate = JSON.parse(JSON.stringify({...payload, match: spectatorMatch}));

	getSocketIO().to(getMatchPlayersRoomName(match)).emit(socketEvent, playerPayload);
	getSocketIO().to(getMatchSpectatorsRoomName(match)).emit(socketEvent, spectatorPayload);
}
