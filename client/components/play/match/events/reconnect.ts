import {joinMatchLink} from '@/components/play/match/events/open-match';
import {useMatchContext} from '@/components/play/match/Match';
import {socketClient} from '@/util/socket/socketio';
import {useEffect} from 'react';

export function listenForConnectEvent() {
	const {linkCode, match, setTimerDisabled} = useMatchContext();
	const matchId = match?.id;
	useEffect(() => {
		if (!matchId) return;
		const socket = socketClient();
		function onDisconnect() {
			setTimerDisabled(true);
		}
		function onConnect() {
			if (linkCode) joinMatchLink(linkCode);
		}
		if (socket.connected) onConnect();
		socket.on('disconnect', onDisconnect);
		socket.on('connect', onConnect);
		return () => {
			socket.off('disconnect', onDisconnect);
			socket.off('connect', onConnect);
		};
	}, [linkCode, matchId, setTimerDisabled]);
}
