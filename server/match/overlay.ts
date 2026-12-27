import {authenticateSocket, bindSessionRooms, SocketData} from '@/server/match/session';
import {onSocketEvent} from '@/server/match/socket_event';
import {ClientToServerEvents, ServerToClientEvents} from '@/shared/match/socketio.types';
import {overlayState} from '@/shared/overlay';
import {createHash} from 'node:crypto';
import {DefaultEventsMap, Namespace} from 'socket.io';
import {z} from 'zod';

type OverlayNamespace = Namespace<
	ClientToServerEvents,
	ServerToClientEvents,
	DefaultEventsMap,
	SocketData
>;

export function initOverlay(overlay: OverlayNamespace) {
	overlay.use((client, next) => {
		const {viewer, publisher} = client.handshake.auth;
		if (typeof viewer === 'string' && /^[a-f0-9]{64}$/.test(viewer)) {
			return next();
		}

		if (!z.uuid().safeParse(publisher).success) {
			return next(new Error('Invalid overlay'));
		}
		return authenticateSocket(client, (error) => {
			if (error || !client.data.session) return next(new Error('Invalid session'));
			next();
		});
	});

	overlay.on('connection', (client) => {
		const {viewer, publisher} = client.handshake.auth;
		if (!client.data.session) {
			client.join(`view:${viewer}`);
			client.to(`publish:${viewer}`).emit('requestTimer');
			return;
		}

		bindSessionRooms(client);
		const id = createHash('sha256').update(publisher).digest('hex');
		client.join(`publish:${id}`);
		const viewers = `view:${id}`;
		onSocketEvent(client, 'publishTimer', z.tuple([overlayState]), (state) => {
			overlay.to(viewers).emit('timerState', client.id, state);
		});
		client.on('disconnect', () => overlay.to(viewers).emit('timerState', client.id, null));
	});
}
