import {cn} from '@/util/cn';
import React, {CSSProperties, HTMLAttributes, PointerEvent, useEffect, useRef} from 'react';

export interface TiltCardProps extends HTMLAttributes<HTMLDivElement> {
	index?: number;
	tilt?: number;
}

export default function TiltCard({
	index = 0,
	tilt = 11,
	className,
	style,
	children,
	onPointerMove,
	onPointerLeave,
	...rest
}: TiltCardProps) {
	const root = useRef<HTMLDivElement>(null);
	const frame = useRef(0);

	useEffect(() => () => cancelAnimationFrame(frame.current), []);

	function handleMove(event: PointerEvent<HTMLDivElement>) {
		onPointerMove?.(event);
		const element = root.current;
		if (!element || event.pointerType === 'touch') {
			return;
		}
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}
		const {clientX, clientY} = event;
		cancelAnimationFrame(frame.current);
		frame.current = requestAnimationFrame(() => {
			const rect = element.getBoundingClientRect();
			const x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
			const y = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
			element.style.setProperty('--rx', `${((0.5 - y) * 2 * tilt).toFixed(2)}deg`);
			element.style.setProperty('--ry', `${((x - 0.5) * 2 * tilt).toFixed(2)}deg`);
			element.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
			element.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
			element.setAttribute('data-active', '');
		});
	}

	function handleLeave(event: PointerEvent<HTMLDivElement>) {
		onPointerLeave?.(event);
		const element = root.current;
		cancelAnimationFrame(frame.current);
		if (!element) {
			return;
		}
		element.removeAttribute('data-active');
		element.style.setProperty('--rx', '0deg');
		element.style.setProperty('--ry', '0deg');
	}

	return (
		<div
			{...rest}
			ref={root}
			className={cn('recap-fx-tilt', className)}
			style={{...style, '--i': index} as CSSProperties}
			onPointerMove={handleMove}
			onPointerLeave={handleLeave}
		>
			<div className="recap-fx-tilt-body">
				<span className="recap-fx-tilt-glass" aria-hidden="true" />
				<span className="recap-fx-tilt-shine" aria-hidden="true" />
				<div className="recap-fx-tilt-content">{children}</div>
			</div>
		</div>
	);
}
