import {BaseLayout, EDGES, isSolved, oppositeFace, SOLVED_STATE} from '@/server/util/solve/turns';

export interface ZZSolve {
	variant: 'eoline' | 'eocross';
	start: number;
	slots: {name: string; end: number}[];
}

function axisLayout(layout: BaseLayout, axis: number) {
	const vertical = [layout.base, layout.top];
	const axial = [axis, oppositeFace(axis)];
	const on = (faces: number[]) => (sticker: number) => faces.includes(SOLVED_STATE[sticker]);
	const edges = EDGES.map((stickers) => {
		const primary = stickers.find(on(vertical)) ?? stickers.find(on(axial))!;
		return [primary, stickers.find((sticker) => sticker !== primary)!];
	});
	const baseEdges = EDGES.filter((stickers) => stickers.some(on([layout.base])));
	const line = baseEdges.filter((stickers) => stickers.some(on(axial))).flat();
	const slots = layout.slots.map(({name, stickers}) => {
		const side = stickers.map((sticker) => SOLVED_STATE[sticker]);
		const edge = baseEdges.find(
			(candidate) => !candidate.some(on(axial)) && candidate.every(on(side)),
		)!;
		return {name, stickers: [...line, ...edge, ...stickers]};
	});
	const oriented = (state: number[]) =>
		edges.every(
			([primary, other]) =>
				vertical.includes(state[primary]) ||
				(axial.includes(state[primary]) && !vertical.includes(state[other])),
		);
	return {line, slots, oriented};
}

export function findZZSolve(states: number[][], layout: BaseLayout, f2l: number): ZZSolve | null {
	let best: ZZSolve | null = null;
	const sides = [0, 1, 2, 3, 4, 5].filter((face) => face !== layout.base && face !== layout.top);

	for (const axis of sides.filter((face) => face < oppositeFace(face))) {
		const {line, slots, oriented} = axisLayout(layout, axis);
		if (!oriented(states[f2l])) continue;

		const ready = (i: number) => oriented(states[i]) && isSolved(states[i], line);
		const slotEnds = (from: number) =>
			slots
				.map(({name, stickers}) => {
					let end = from;
					while (end < f2l && !isSolved(states[end], stickers)) end++;
					return {name, end};
				})
				.sort((a, b) => a.end - b.end);

		for (let i = 0; i < f2l; i++) {
			if (!ready(i)) continue;
			const ends = slotEnds(i);
			if (!ends.every(({end}) => oriented(states[end]))) continue;

			const next = ends.find(({end}) => end > i)?.end ?? f2l;
			let cross = i;
			while (cross < f2l && !isSolved(states[cross], layout.cross)) cross++;
			const variant = ends[1].end > cross ? 'eocross' : 'eoline';
			let start = cross;
			if (variant === 'eoline') {
				start = next;
				while (start > i && ready(start - 1)) start--;
				if (start === next) start = i;
			}
			const found = slotEnds(start);
			if (found[1].end <= start || !oriented(states[start])) continue;

			found[found.length - 1].end = f2l;
			if (!best || start < best.start) best = {variant, start, slots: found};
			break;
		}
	}

	return best;
}
