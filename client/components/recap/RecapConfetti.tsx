import confetti from 'canvas-confetti';
import React, {useEffect, useRef} from 'react';

export default function RecapConfetti() {
	const canvas = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		const element = canvas.current;
		if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		const burst = confetti.create(element, {resize: true});
		const narrow = element.clientWidth < 600;
		for (const side of [0, 1]) {
			burst({
				origin: {x: side, y: 0.72},
				angle: side ? 122 : 58,
				spread: 58,
				startVelocity: narrow ? 36 : 45,
				particleCount: narrow ? 32 : 55,
				ticks: 100,
				gravity: 0.9,
				scalar: 0.85,
				shapes: ['square'],
				colors: ['#ff7246', '#ffc744', '#f6f3e8', '#24be95', '#468afa', '#ec4543'],
			});
		}
		return () => burst.reset();
	}, []);

	return (
		<canvas
			ref={canvas}
			aria-hidden="true"
			className="pointer-events-none absolute inset-0 size-full"
		/>
	);
}
