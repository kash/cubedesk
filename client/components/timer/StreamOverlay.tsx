import type {OverlayClientEvents, OverlayServerEvents, OverlayState} from '@/shared/overlay';
import {StreamSettings, useStreamSettings} from '@/components/timer/helpers/overlay';
import {getSolveDb} from '@/db/solves/init';
import {RootState} from '@/reducers/reducers';
import {Solve} from '@/types/solve';
import {useEventListener} from '@/util/event_handler';
import {useSettings} from '@/util/hooks/useSettings';
import {getTimeString} from '@/util/time';
import {toastError} from '@/util/toast';
import React, {useEffect, useRef, useState} from 'react';
import {useSelector} from 'react-redux';
import {io, Socket} from 'socket.io-client';

type Publisher = Socket<OverlayServerEvents, OverlayClientEvents>;

export default function StreamOverlay() {
	const {settings} = useStreamSettings();
	return settings.publisher ? <PublisherTimer key={settings.publisher} {...settings} /> : null;
}

function PublisherTimer({publisher, color, shadow, inspection, keepResult}: StreamSettings) {
	const {solving, timeStartedAt, inInspection, inspectionTimer, dnfTime, finalTime} = useSelector(
		(state: RootState) => state.timer,
	);
	const decimals = useSettings('timer_decimal_points');
	const font = useSettings('timer_font_family');
	const [result, setResult] = useState<Solve | null>(null);
	const socket = useRef<Publisher | null>(null);
	const snapshot = useRef<OverlayState | null>(null);

	useEventListener('solveSavedEvent', (solve) => {
		if (solve.from_timer) setResult(solve);
	});
	useEventListener('solveDbUpdatedEvent', (solve) => {
		if (result && (!solve || solve.id === result.id)) {
			setResult(getSolveDb().get(result.id));
		}
	});

	useEffect(() => {
		if (solving || finalTime === -1) setResult(null);
	}, [solving, finalTime]);

	const startedAt = solving && timeStartedAt ? timeStartedAt.getTime() : null;
	let display = getTimeString(0, decimals);
	if (inInspection && inspection) {
		display = dnfTime ? 'DNF' : inspectionTimer <= 2 ? '+2' : String(inspectionTimer - 2);
	} else if (!solving && result) {
		display = keepResult
			? getTimeString(result, decimals) + (result.plus_two && !result.dnf ? '+' : '')
			: '';
	}

	useEffect(() => {
		const client: Publisher = io('/overlay', {auth: {publisher}, forceNew: true});
		socket.current = client;
		function publish() {
			if (snapshot.current) client.emit('publishTimer', snapshot.current);
		}
		client.once('connect_error', () => toastError('Could not connect the stream overlay.'));
		client.on('connect', publish);
		client.on('requestTimer', publish);
		return () => {
			client.disconnect();
			socket.current = null;
		};
	}, [publisher]);

	useEffect(() => {
		if (snapshot.current?.startedAt && !startedAt && finalTime && finalTime > 0 && !result) {
			return;
		}
		snapshot.current = {startedAt, display, decimals, font, color, shadow};
		if (socket.current?.connected) socket.current.emit('publishTimer', snapshot.current);
	}, [startedAt, display, decimals, font, color, shadow, finalTime, result]);

	return null;
}
