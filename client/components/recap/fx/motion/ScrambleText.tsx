import {cn} from '@/util/cn';
import React, {useLayoutEffect, useRef} from 'react';

const GLYPHS = ['R', 'U', 'F', 'L', 'D', 'B', 'R', 'U', 'F', '2', "'"];
const TICK = 48;

export interface ScrambleTextProps {
	text: string;
	delay?: number;
	duration?: number;
	className?: string;
}

export default function ScrambleText({
	text,
	delay = 0,
	duration = 700,
	className,
}: ScrambleTextProps) {
	const root = useRef<HTMLSpanElement>(null);

	useLayoutEffect(() => {
		const element = root.current;
		if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}
		const chars = Array.from(element.querySelectorAll<HTMLElement>('[data-char]'));
		const span = Math.max(1, chars.length - 1);
		const settle = Math.min(260, duration * 0.4);
		const reset = () => {
			chars.forEach((char) => {
				char.removeAttribute('data-state');
				char.removeAttribute('data-glyph');
			});
		};
		chars.forEach((char) => char.setAttribute('data-state', 'wait'));
		let frame = 0;
		let start = 0;
		let last = -TICK;
		let seed = text.length;
		let wait = delay;
		const tick = (now: number) => {
			if (!start) {
				start = now;
				wait +=
					parseFloat(getComputedStyle(element).getPropertyValue('--recap-fx-twist')) || 0;
			}
			const elapsed = now - start - wait;
			if (elapsed - last >= TICK) {
				last = elapsed;
				chars.forEach((char, index) => {
					const begin = (index / span) * (duration - settle);
					if (elapsed >= begin + settle) {
						char.removeAttribute('data-state');
						char.removeAttribute('data-glyph');
					} else if (elapsed >= begin) {
						seed = (seed * 31 + index * 7 + 11) % 9973;
						char.setAttribute('data-state', 'spin');
						char.setAttribute('data-glyph', GLYPHS[seed % GLYPHS.length]);
					}
				});
			}
			if (elapsed < duration) {
				frame = requestAnimationFrame(tick);
			} else {
				reset();
			}
		};
		frame = requestAnimationFrame(tick);
		return () => {
			cancelAnimationFrame(frame);
			reset();
		};
	}, [text, delay, duration]);

	return (
		<span ref={root} className={cn('recap-fx-scramble', className)}>
			{Array.from(text).map((char, index) =>
				char === ' ' ? (
					' '
				) : (
					<span key={index} data-char="">
						{char}
					</span>
				),
			)}
		</span>
	);
}
