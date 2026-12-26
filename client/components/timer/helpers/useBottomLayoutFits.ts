import {useLayoutEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';

const MODULES_HEIGHT = 300;
const GRID_GAP = 15;
const BREATHING_ROOM = 80;

function bottomLayoutFits(grid: HTMLElement, main: HTMLElement, content: HTMLElement) {
	const available = grid.clientHeight - MODULES_HEIGHT - GRID_GAP;
	const bottomLayoutWidth = grid.clientWidth;

	let needed = content.offsetHeight;
	if (main.clientWidth !== bottomLayoutWidth) {
		const width = main.style.width;
		main.style.width = bottomLayoutWidth + 'px';
		needed = content.offsetHeight;
		main.style.width = width;
	}

	return needed + BREATHING_ROOM <= available;
}

export function useBottomLayoutFits(enabled: boolean, scramble: string | undefined) {
	const gridRef = useRef<HTMLDivElement>(null);
	const mainRef = useRef<HTMLDivElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);
	const [fits, setFits] = useState(true);

	useLayoutEffect(() => {
		const grid = gridRef.current;
		const main = mainRef.current;
		const content = contentRef.current;
		if (!enabled || !grid || !main || !content) {
			return;
		}

		const measure = () => setFits(bottomLayoutFits(grid, main, content));
		measure();

		const observer = new ResizeObserver(() => flushSync(measure));
		observer.observe(grid);
		observer.observe(content);
		return () => observer.disconnect();
	}, [enabled, scramble]);

	return {fits, gridRef, mainRef, contentRef};
}
