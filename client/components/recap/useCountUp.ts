import {useEffect, useState} from 'react';

export function useCountUp(target: number, duration = 1400, delay = 250) {
	const [value, setValue] = useState(0);

	useEffect(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			setValue(target);
			return;
		}

		let frame = 0;
		const startAt = performance.now() + delay;

		function tick(now: number) {
			const progress = Math.min(1, Math.max(0, (now - startAt) / duration));
			setValue(target * (1 - Math.pow(2, -10 * progress)));
			if (progress < 1) {
				frame = requestAnimationFrame(tick);
			} else {
				setValue(target);
			}
		}

		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [target, duration, delay]);

	return value;
}
