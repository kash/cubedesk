import {generateUUID} from '@/shared/code';
import {LobbyEndReason, LobbyUpdate} from '@/shared/match/socketio.types';
import {socketClient} from '@/util/socket/socketio';
import {useEffect, useState} from 'react';

type LobbyState =
	| {status: 'joining'}
	| {status: 'cooldown'; deadline: number}
	| {status: 'searching'; since: number}
	| {status: 'found'; lobbyId: string; opponent: string; deadline: number; ready: boolean}
	| {status: 'ended'; reason: LobbyEndReason | 'disconnected'}
	| {status: 'started'; linkCode: string};

export function useLobby(busy: boolean) {
	const [requestId, setRequestId] = useState<string | null>(generateUUID);
	const [lobby, setLobby] = useState<LobbyState>({status: 'joining'});

	useEffect(() => {
		if (!requestId) return;
		const socket = socketClient();
		let lobbyId: string | undefined;
		let timer: ReturnType<typeof setTimeout>;
		let active = true;

		function leave() {
			clearTimeout(timer);
			if (active && socket.connected) socket.emit('playerLeftLobby');
			active = false;
		}

		function end(reason: LobbyEndReason | 'disconnected') {
			if (!active) return;
			leave();
			setLobby({status: 'ended', reason});
		}

		function disconnect() {
			end('disconnected');
		}

		function join() {
			if (active && requestId) socket.emit('playerJoinedLobby', requestId);
		}

		function update(data: LobbyUpdate) {
			if (!active) return;
			if (data.status === 'cooldown') {
				if (requestId !== data.requestId) return;
				clearTimeout(timer);
				setLobby({status: 'cooldown', deadline: Date.now() + data.remainingMs});
				timer = setTimeout(() => {
					setLobby({status: 'joining'});
					setRequestId(generateUUID());
				}, data.remainingMs);
				return;
			}
			if (data.status === 'searching') {
				if (requestId !== data.requestId) return;
				lobbyId = data.lobbyId;
				clearTimeout(timer);
				timer = setTimeout(() => end('expired'), data.remainingMs);
				setLobby({status: 'searching', since: Date.now()});
				return;
			}
			if (data.lobbyId !== lobbyId) return;
			clearTimeout(timer);
			switch (data.status) {
				case 'ended':
					end(data.reason);
					break;
				case 'found':
					timer = setTimeout(() => end('timeout'), data.remainingMs + 2000);
					setLobby({
						status: 'found',
						lobbyId,
						opponent: data.opponent,
						deadline: Date.now() + data.remainingMs,
						ready: false,
					});
					break;
				case 'started':
					leave();
					setLobby(data);
					break;
			}
		}

		socket.on('lobbyUpdate', update);
		socket.on('disconnect', disconnect);
		timer = setTimeout(() => end('failed'), 10_000);
		if (socket.connected) join();
		else {
			socket.once('connect', join);
			socket.connect();
		}

		return () => {
			leave();
			socket.off('connect', join);
			socket.off('disconnect', disconnect);
			socket.off('lobbyUpdate', update);
		};
	}, [requestId]);

	useEffect(() => {
		if (lobby.status === 'found' && lobby.ready && !busy && socketClient().connected) {
			socketClient().emit('playerReadyForMatch', lobby.lobbyId);
		}
	}, [lobby, busy]);

	function ready() {
		setLobby((current) =>
			current.status === 'found' && current.deadline > Date.now()
				? {...current, ready: true}
				: current,
		);
	}

	function rejoin() {
		setLobby({status: 'joining'});
		setRequestId(generateUUID());
	}

	function cancel() {
		if (lobby.status === 'found' && lobby.ready) {
			socketClient().emit('playerLeftLobby');
			return;
		}
		setRequestId(null);
		setLobby({status: 'ended', reason: 'cancelled'});
	}

	return {lobby, ready, rejoin, cancel};
}
