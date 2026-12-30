import {SocketConst} from '@/client/shared/socket_costs';
import {SCRAMBLE_VERSION} from '@/shared/match/consts';
import {ClientToServerEvents, ServerToClientEvents} from '@/shared/match/socketio.types';
import {checkConnection, isOnline} from '@/util/online';
import {toastError} from '@/util/toast';
import {checkSession} from '@/util/trpc';
import {io, Socket} from 'socket.io-client';

// Connected on first use instead of on page load, so visitors who never use live features don't connect
let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
let initiated = false;

export function initSocketIO() {
	if (socket) {
		return;
	}

	socket = io({
		forceNew: true,
		auth: {scrambleVersion: SCRAMBLE_VERSION},
	});

	socket.on('connect', onReconnect);
	socket.on('disconnect', onDisconnect);
	socket.on('connect_error', (error) => {
		if (error.message === 'Invalid session') checkSession();
	});
}

function onDisconnect(reason: Socket.DisconnectReason) {
	if (reason === 'io server disconnect') {
		setTimeout(() => {
			if (!isSocketConnected()) checkSession();
		}, 500);
	}
	if (isSocketConnected()) {
		return;
	}
	if (isOnline()) void checkConnection();

	setTimeout(() => {
		// TODO FUTURE investigate this
		if (isOnline() && socket && !socket.connected) {
			toastError('Lost connection to server. Please check your connection to the Internet.');
		}
	}, SocketConst.CLIENT_RECONNECT_BEFORE_ALERT_TIMEOUT_MS);
}

function onReconnect() {
	if (!initiated) {
		initiated = true;
		return;
	}

	checkSession();
}

export function isSocketConnected() {
	return Boolean(socket?.connected);
}

export function socketClient() {
	initSocketIO();
	return socket!;
}
