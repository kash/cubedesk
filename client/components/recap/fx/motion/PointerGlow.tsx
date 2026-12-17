import {cn} from '@/util/cn';
import React, {useEffect, useRef} from 'react';

export interface PointerGlowProps {
	className?: string;
}

export default function PointerGlow({className}: PointerGlowProps) {
	const glow = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const element = glow.current;
		const host = element?.parentElement;
		if (!element || !host || window.matchMedia('(hover: none)').matches) {
			return;
		}
		let frame = 0;
		let x = 0;
		let y = 0;
		let targetX = 0;
		let targetY = 0;
		let placed = false;
		const step = () => {
			x += (targetX - x) * 0.14;
			y += (targetY - y) * 0.14;
			element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
			frame =
				Math.abs(targetX - x) + Math.abs(targetY - y) > 0.5
					? requestAnimationFrame(step)
					: 0;
		};
		const move = (event: PointerEvent) => {
			if (event.pointerType === 'touch') {
				return;
			}
			const rect = host.getBoundingClientRect();
			targetX = event.clientX - rect.left;
			targetY = event.clientY - rect.top;
			if (!placed) {
				placed = true;
				x = targetX;
				y = targetY;
			}
			element.setAttribute('data-active', '');
			frame = frame || requestAnimationFrame(step);
		};
		const leave = () => element.removeAttribute('data-active');
		host.addEventListener('pointermove', move);
		host.addEventListener('pointerleave', leave);
		return () => {
			cancelAnimationFrame(frame);
			host.removeEventListener('pointermove', move);
			host.removeEventListener('pointerleave', leave);
		};
	}, []);

	return <div ref={glow} className={cn('recap-fx-glow', className)} aria-hidden="true" />;
}
