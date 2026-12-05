import type {PllArrow, PllDiagram} from '@/components/trainer/util/pll';
import {
	applyAlg,
	colorMap,
	Cube,
	Face,
	invertAlg,
	lastLayerOnly,
	lastLayerOriented,
	solvedCube,
	stickerKey,
	Vec,
} from '@/components/trainer/util/nxn';

const SIZE = 4;
const TOP = SIZE - 1;
const GRAY = '#3F464F';
const HIGHLIGHT = '#000000';
const AUFS = ['', 'U', 'U2', "U'"];
const ROTATIONS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((first) =>
	['', 'y', 'y2', "y'"].map((second) => `${first} ${second}`.trim()),
);

type Side = [Vec, Vec];
type Slot = {cell: [number, number]; sides: Side[]};

const toCell = (coord: number) => (coord + TOP) / 2;
const CENTER = TOP / 2;

const SLOTS: Slot[] = [
	...[-TOP, TOP].flatMap((z) =>
		[-TOP, TOP].map((x): Slot => ({
			cell: [toCell(x), toCell(z)],
			sides: [
				[
					[x, TOP, z],
					[Math.sign(x), 0, 0],
				],
				[
					[x, TOP, z],
					[0, 0, Math.sign(z)],
				],
			],
		})),
	),
	...[-TOP, TOP].flatMap((edge): Slot[] => [
		{
			cell: [CENTER, toCell(edge)],
			sides: [-1, 1].map((x): Side => [
				[x, TOP, edge],
				[0, 0, Math.sign(edge)],
			]),
		},
		{
			cell: [toCell(edge), CENTER],
			sides: [-1, 1].map((z): Side => [
				[edge, TOP, z],
				[Math.sign(edge), 0, 0],
			]),
		},
	]),
];

function pieceId(colors: Map<string, Face>, slot: Slot) {
	const faces = slot.sides.map(([p, n]) => colors.get(stickerKey(p, n)));
	if (faces.length === 2 && slot.cell.includes(CENTER)) {
		return faces[0] === faces[1] ? faces[0] : null;
	}
	return [...faces].sort().join('');
}

function getPermutation(cube: Cube) {
	const colors = colorMap(cube);
	const solved = colorMap(solvedCube(SIZE));
	const homes = new Map(SLOTS.map((slot, index) => [pieceId(solved, slot), index]));
	const permutation: number[] = [];
	for (const slot of SLOTS) {
		const home = homes.get(pieceId(colors, slot));
		if (home === undefined) return null;
		permutation.push(home);
	}
	return permutation;
}

function getComplexity(permutation: number[]) {
	let moved = 0;
	let longest = 0;
	const seen = new Set<number>();
	permutation.forEach((_, start) => {
		let length = 0;
		for (let slot = start; !seen.has(slot); slot = permutation[slot]) {
			seen.add(slot);
			length += 1;
		}
		if (length > 1) {
			moved += length;
			longest = Math.max(longest, length);
		}
	});
	return moved * 10 + longest;
}

function getCaseCube(inverse: string, auf: string) {
	for (const rotation of ROTATIONS) {
		const cube = applyAlg(solvedCube(SIZE), `${rotation} ${invertAlg(auf)} ${inverse}`);
		if (lastLayerOnly(cube) && lastLayerOriented(cube)) return cube;
	}
	return null;
}

export function get444PllDiagram(solution: string): PllDiagram | null {
	let best: {cube: Cube; permutation: number[]} | null = null;
	try {
		const inverse = invertAlg(solution);
		if (!inverse) return null;
		for (const auf of AUFS) {
			const cube = getCaseCube(inverse, auf);
			const permutation = cube && getPermutation(cube);
			if (
				cube &&
				permutation &&
				(!best || getComplexity(permutation) < getComplexity(best.permutation))
			) {
				best = {cube, permutation};
			}
		}
	} catch {
		return null;
	}
	if (!best) return null;
	const {permutation} = best;

	const movedStickers = new Set(
		SLOTS.flatMap((slot, index) =>
			permutation[index] === index ? [] : slot.sides.map(([p, n]) => stickerKey(p, n)),
		),
	);

	const colors: string[] = [];
	const coord = (i: number) => 1 - SIZE + 2 * i;
	for (let row = 0; row < SIZE + 2; row++) {
		for (let col = 0; col < SIZE + 2; col++) {
			const outerRow = row === 0 || row === SIZE + 1;
			const outerCol = col === 0 || col === SIZE + 1;
			if (outerRow && outerCol) continue;
			let key: string | null = null;
			if (row === 0) key = stickerKey([coord(col - 1), TOP, -TOP], [0, 0, -1]);
			else if (row === SIZE + 1) key = stickerKey([coord(col - 1), TOP, TOP], [0, 0, 1]);
			else if (col === 0) key = stickerKey([-TOP, TOP, coord(row - 1)], [-1, 0, 0]);
			else if (col === SIZE + 1) key = stickerKey([TOP, TOP, coord(row - 1)], [1, 0, 0]);
			colors.push(key && movedStickers.has(key) ? HIGHLIGHT : GRAY);
		}
	}

	const arrows: PllArrow[] = [];
	permutation.forEach((target, slot) => {
		if (target === slot) return;
		const double = permutation[target] === slot;
		if (double && target < slot) return;
		arrows.push({from: SLOTS[slot].cell, to: SLOTS[target].cell, double});
	});

	return {colors, arrows};
}
