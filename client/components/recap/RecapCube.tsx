import ScrambleVisual from '@/components/modules/scramble/ScrambleVisual';
import {createRecapCube, DEFAULT_SCRAMBLE, parseScramble} from '@/components/recap/recap-cube';
import {ArrowsLeftRight} from 'phosphor-react';
import React, {useEffect, useMemo, useRef, useState} from 'react';

const SOLVED_SCRAMBLE = "R R'";

interface Props {
	year: number;
	scramble?: string | null;
	progress: number;
}

export default function RecapCube({year, scramble, progress}: Props) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const cube = useRef<ReturnType<typeof createRecapCube>>(null);
	const drag = useRef<{x: number; y: number} | null>(null);
	const [fallback, setFallback] = useState(false);
	const personal = useMemo(() => parseScramble(scramble), [scramble]);
	const moves = useMemo(() => personal ?? DEFAULT_SCRAMBLE.split(' '), [personal]);
	const remaining = progress === 1 ? 0 : Math.max(1, Math.round((1 - progress) * moves.length));

	useEffect(() => {
		if (!canvas.current) return;
		const model = createRecapCube(canvas.current, moves, year);
		if (!model) {
			setFallback(true);
			return;
		}
		cube.current = model;
		return () => {
			model.dispose();
			cube.current = null;
		};
	}, [moves, year]);

	useEffect(() => {
		cube.current?.show(progress, remaining);
	}, [progress, remaining, moves, year]);

	return (
		<figure className="recap-art">
			{fallback ? (
				<div className="recap-net">
					<ScrambleVisual
						eventType="333"
						scramble={remaining ? moves.slice(0, remaining).join(' ') : SOLVED_SCRAMBLE}
						compact
					/>
				</div>
			) : (
				<canvas
					ref={canvas}
					aria-label="3×3 cube that solves as you advance through the recap"
					onPointerDown={(event) => {
						if (!event.isPrimary) return;
						drag.current = {x: event.clientX, y: event.clientY};
						event.currentTarget.setPointerCapture(event.pointerId);
					}}
					onPointerMove={(event) => {
						if (!drag.current || !event.isPrimary) return;
						cube.current?.rotate(
							event.clientX - drag.current.x,
							event.clientY - drag.current.y,
						);
						drag.current = {x: event.clientX, y: event.clientY};
					}}
					onLostPointerCapture={() => {
						drag.current = null;
					}}
				/>
			)}
			<figcaption>
				<span>
					{progress === 0 && personal
						? 'Scramble from best 3×3'
						: remaining
							? `${remaining} ${remaining === 1 ? 'turn' : 'turns'} left`
							: 'Solved'}
				</span>
				{!fallback && (
					<span>
						<ArrowsLeftRight aria-hidden="true" /> Drag to rotate
					</span>
				)}
			</figcaption>
		</figure>
	);
}
