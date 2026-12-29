export interface ClockFace {
	dials: number[];
	pins: boolean[];
}

export interface ClockVisual {
	front: ClockFace;
	back: ClockFace;
}

const PINS = [
	{name: 'UL', dials: [0, 1, 3, 4], oppositeCorner: 2},
	{name: 'UR', dials: [1, 2, 4, 5], oppositeCorner: 0},
	{name: 'DL', dials: [3, 4, 6, 7], oppositeCorner: 8},
	{name: 'DR', dials: [4, 5, 7, 8], oppositeCorner: 6},
];

export function layoutClock(scramble: string): ClockVisual | null {
	let front = Array<number>(9).fill(0);
	let back = Array<number>(9).fill(0);
	const pins = Array<boolean>(4).fill(false);

	for (const token of scramble.trim().split(/\s+/)) {
		if (token === 'y2') {
			[front, back] = [back, front];
			pins.fill(false);
			continue;
		}

		const move = /^(ALL|[UD][LR]?|[LR])(?:([0-6])([+-]))?$/.exec(token);
		if (!move) return null;

		const [, group, hours, sign] = move;
		for (const [index, pin] of PINS.entries()) {
			if (group === 'ALL' || pin.name.includes(group)) pins[index] = true;
		}
		if (!hours) continue;

		const turn = Number(hours) * (sign === '+' ? 1 : -1);
		const dials = new Set<number>();
		for (const [index, pin] of PINS.entries()) {
			if (!pins[index]) continue;
			for (const dial of pin.dials) dials.add(dial);
			const corner = pin.oppositeCorner;
			back[corner] = (back[corner] - turn + 12) % 12;
		}
		for (const dial of dials) {
			front[dial] = (front[dial] + turn + 12) % 12;
		}
		pins.fill(false);
	}

	return {
		front: {dials: front, pins},
		back: {dials: back, pins: [!pins[1], !pins[0], !pins[3], !pins[2]]},
	};
}
