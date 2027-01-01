import {useCallback, useEffect, useState} from 'react';
import {positionAt, Replay, START} from './replay';

export function usePlayback(replay: Replay | null) {
	const {turns, duration} = replay ?? {turns: [], duration: 0};
	const [position, setPosition] = useState(START);
	const [playingFrom, setPlayingFrom] = useState<number | null>(null);
	const [speed, setSpeed] = useState(1);
	const playing = playingFrom !== null;
	const current = Math.ceil(position.cursor);
	const next = Math.floor(position.cursor) + 1;
	const finished = position.cursor === turns.length;
	const elapsed = Math.max(0, position.time);

	useEffect(() => {
		if (playingFrom === null) return;
		const from = playingFrom;
		const start = performance.now();
		let frame = requestAnimationFrame(tick);

		function tick(now: number) {
			const time = Math.min(duration, from + Math.max(0, now - start) * speed);
			setPosition(positionAt(turns, time));
			if (time === duration) setPlayingFrom(null);
			else frame = requestAnimationFrame(tick);
		}

		return () => cancelAnimationFrame(frame);
	}, [playingFrom, speed, duration, turns]);

	const step = useCallback(
		(index: number) => {
			setPlayingFrom(null);
			setPosition(index === 0 ? START : {time: turns[index - 1].completedAt, cursor: index});
		},
		[turns],
	);

	const seek = useCallback(
		(value: number) => {
			if (!duration || value === 0) return step(value);
			setPlayingFrom(null);
			setPosition(positionAt(turns, value));
		},
		[duration, step, turns],
	);

	function togglePlay() {
		if (playing) {
			setPlayingFrom(null);
		} else {
			if (finished) setPosition(START);
			setPlayingFrom(finished ? START.time : position.time);
		}
	}

	function changeSpeed(value: number) {
		if (playing) setPlayingFrom(position.time);
		setSpeed(value);
	}

	return {
		position,
		playing,
		current,
		next,
		finished,
		elapsed,
		step,
		seek,
		togglePlay,
		speed,
		changeSpeed,
		pause: () => setPlayingFrom(null),
	};
}
