import type {OverlayClientEvents, OverlayServerEvents, OverlayState} from '@/shared/overlay';
import {StreamSettings, useStreamSettings} from '@/components/timer/helpers/overlay';
import {fetchSolve, FilterSolvesOptions} from '@/db/solves/query';
import {getCurrentAverage} from '@/db/solves/stats/solves/average/average';
import {RootState} from '@/reducers/reducers';
import {useEventListener} from '@/util/event_handler';
import {useSettings} from '@/util/hooks/useSettings';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {getTimeString} from '@/util/time';
import {toastError} from '@/util/toast';
import React, {useEffect, useRef, useState} from 'react';
import {useSelector} from 'react-redux';
import {io, Socket} from 'socket.io-client';

type Publisher = Socket<OverlayServerEvents, OverlayClientEvents>;

interface Props {
	solvesFilter: FilterSolvesOptions;
}

export default function StreamOverlay({solvesFilter}: Props) {
	const {settings} = useStreamSettings();
	return settings.publisher ? (
		<PublisherTimer key={settings.publisher} {...settings} solvesFilter={solvesFilter} />
	) : null;
}

function PublisherTimer({
	publisher,
	color,
	shadow,
	inspection,
	keepResult,
	showAo5,
	showAo12,
	solvesFilter,
}: StreamSettings & Props) {
	const {solving, timeStartedAt, inInspection, inspectionTimer, dnfTime, finalTime} = useSelector(
		(state: RootState) => state.timer,
	);
	const decimals = useSettings('timer_decimal_points');
	const font = useSettings('timer_font_family');
	const [resultId, setResultId] = useState<string | null>(null);
	const socket = useRef<Publisher | null>(null);
	const snapshot = useRef<OverlayState | null>(null);

	useSolveDb();
	const result = resultId ? fetchSolve(resultId) : null;
	const ao5 = showAo5 ? (getCurrentAverage(solvesFilter, 5)?.time ?? null) : undefined;
	const ao12 = showAo12 ? (getCurrentAverage(solvesFilter, 12)?.time ?? null) : undefined;

	useEventListener('solveSavedEvent', (solve) => {
		if (solve.from_timer) setResultId(solve.id);
	});

	useEffect(() => {
		if (solving || finalTime === -1) setResultId(null);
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
		snapshot.current = {startedAt, display, ao5, ao12, decimals, font, color, shadow};
		if (socket.current?.connected) socket.current.emit('publishTimer', snapshot.current);
	}, [startedAt, display, ao5, ao12, decimals, font, color, shadow, finalTime, result]);

	return null;
}
