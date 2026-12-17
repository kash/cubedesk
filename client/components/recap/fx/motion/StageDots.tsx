import {cn} from '@/util/cn';
import React, {PointerEvent, useEffect, useRef} from 'react';

export interface StageDotsProps {
	count: number;
	index: number;
	onSelect?: (index: number) => void;
	label?: (index: number) => string;
	className?: string;
}

const REACH = 56;

export default function StageDots({count, index, onSelect, label, className}: StageDotsProps) {
	const root = useRef<HTMLDivElement>(null);
	const frame = useRef(0);

	useEffect(() => () => cancelAnimationFrame(frame.current), []);

	function pull(clientX: number | null) {
		cancelAnimationFrame(frame.current);
		frame.current = requestAnimationFrame(() => {
			root.current?.querySelectorAll<HTMLElement>('[data-dot]').forEach((dot) => {
				if (clientX === null) {
					dot.style.removeProperty('--pull');
					return;
				}
				const rect = dot.getBoundingClientRect();
				const distance = Math.abs(clientX - (rect.left + rect.width / 2));
				const pull = Math.max(0, 1 - distance / REACH);
				dot.style.setProperty('--pull', (pull * pull).toFixed(3));
			});
		});
	}

	function handleMove(event: PointerEvent<HTMLDivElement>) {
		if (event.pointerType !== 'touch') {
			pull(event.clientX);
		}
	}

	return (
		<div
			ref={root}
			className={cn('recap-fx-dots', className)}
			role="group"
			aria-label="Stages"
			onPointerMove={handleMove}
			onPointerLeave={() => pull(null)}
		>
			{Array.from({length: count}, (_, dot) => (
				<button
					key={dot}
					type="button"
					data-dot=""
					className={cn('recap-fx-dot', {
						'recap-fx-dot-done': dot < index,
						'recap-fx-dot-current': dot === index,
					})}
					aria-label={label ? label(dot) : `Stage ${dot + 1} of ${count}`}
					aria-current={dot === index ? 'step' : undefined}
					onClick={(event) => {
						event.stopPropagation();
						onSelect?.(dot);
					}}
				>
					<span />
				</button>
			))}
		</div>
	);
}
