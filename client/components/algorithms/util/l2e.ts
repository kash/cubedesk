import {
	applyAlg,
	colorMap,
	Cube,
	Face,
	FACES,
	invertAlg,
	solvedCube,
	stickerKey,
	Vec,
} from '@/components/algorithms/util/nxn';

const SIZE = 4;
const OUTER = SIZE - 1;
const ROTATIONS = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((first) =>
	['', 'y', 'y2', "y'"].map((second) => `${first} ${second}`.trim()),
);

export const CUBE_COLORS: Record<Face, string> = {
	U: '#FFFF49',
	R: '#FF4343',
	L: '#FF8A06',
	F: '#246BFD',
	B: '#43FF43',
	D: '#FFFFFF',
};
const GRAY = '#3F464F';

type StickerRef = [Vec, Vec];
type Wing = StickerRef[];
type Dedge = [Wing, Wing];

function faceOf(n: Vec): Face {
	return (Object.keys(FACES) as Face[]).find((face) => n[FACES[face].axis] === FACES[face].sign)!;
}

function buildDedges(): Dedge[] {
	const wings = new Map<string, Wing>();
	for (const {p, n} of solvedCube(SIZE).stickers) {
		const outer = p.filter((v) => Math.abs(v) === OUTER).length;
		if (outer !== 2) continue;
		const key = p.join(',');
		wings.set(key, [...(wings.get(key) ?? []), [p, n]]);
	}
	const dedges = new Map<string, Wing[]>();
	for (const [key, wing] of wings) {
		const p = key.split(',').map(Number);
		const dedgeKey = p.map((v) => (Math.abs(v) === OUTER ? v : 0)).join(',');
		wing.sort((a, b) => faceOf(a[1]).localeCompare(faceOf(b[1])));
		dedges.set(dedgeKey, [...(dedges.get(dedgeKey) ?? []), wing]);
	}
	return [...dedges.values()].map((pair) => pair.sort() as Dedge);
}

export const DEDGES = buildDedges();

export function wingColors(colors: Map<string, Face>, wing: Wing) {
	return wing.map(([p, n]) => colors.get(stickerKey(p, n))!);
}

export function isPaired(colors: Map<string, Face>, dedge: Dedge) {
	return wingColors(colors, dedge[0]).join() === wingColors(colors, dedge[1]).join();
}

export function centersSolved(cube: Cube) {
	return cube.stickers.every(
		(s) => s.p.filter((v) => Math.abs(v) === OUTER).length !== 1 || s.c === faceOf(s.n),
	);
}

export function unpairedDedges(cube: Cube) {
	const colors = colorMap(cube);
	return DEDGES.filter((dedge) => !isPaired(colors, dedge));
}

export function getL2ECube(solution: string): Cube | null {
	const inverse = invertAlg(solution);
	for (const rotation of ROTATIONS) {
		const cube = applyAlg(solvedCube(SIZE), `${rotation} ${inverse}`);
		if (centersSolved(cube)) return unpairedDedges(cube).length === 2 ? cube : null;
	}
	return null;
}

export type IsometricFaces = Record<'U' | 'F' | 'R', string[]>;

export function getL2EDiagram(solution: string): IsometricFaces | null {
	let cube: Cube | null;
	try {
		cube = getL2ECube(solution);
	} catch {
		return null;
	}
	if (!cube) return null;

	const colors = colorMap(cube);
	const highlighted = new Set(
		unpairedDedges(cube).flatMap((dedge) =>
			dedge.flatMap((wing) => wing.map(([p, n]) => stickerKey(p, n))),
		),
	);

	const coord = (i: number) => 1 - SIZE + 2 * i;
	const faces: IsometricFaces = {U: [], F: [], R: []};
	for (let row = 0; row < SIZE; row++) {
		for (let col = 0; col < SIZE; col++) {
			const cells: Record<keyof IsometricFaces, StickerRef> = {
				U: [
					[coord(col), OUTER, coord(row)],
					[0, 1, 0],
				],
				F: [
					[coord(col), -coord(row), OUTER],
					[0, 0, 1],
				],
				R: [
					[OUTER, -coord(row), -coord(col)],
					[1, 0, 0],
				],
			};
			for (const face of ['U', 'F', 'R'] as const) {
				const [p, n] = cells[face];
				const key = stickerKey(p, n);
				const isCenter = p.filter((v) => Math.abs(v) === OUTER).length === 1;
				faces[face].push(
					isCenter || highlighted.has(key) ? CUBE_COLORS[colors.get(key)!] : GRAY,
				);
			}
		}
	}
	return faces;
}

export function getAlgorithmL2EDiagram(algo: {event_type: string; solution?: string | null}) {
	if (algo.event_type !== '444' || !algo.solution) return null;
	return getL2EDiagram(algo.solution);
}
