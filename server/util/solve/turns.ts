export const FACES = 'URFDLB';

export type Vector = [number, number, number];

export interface FaceTurn {
	face: number;
	quarters: number;
}

export interface F2LSlot {
	name: string;
	stickers: number[];
}

export interface BaseLayout {
	base: number;
	top: number;
	cross: number[];
	slots: F2LSlot[];
	firstTwoLayers: number[];
	topFace: number[];
	topEdges: number[];
	lastLayer: number[];
	lastLayerSides: number[];
}

const NORMALS: Vector[] = [
	[0, 1, 0],
	[1, 0, 0],
	[0, 0, 1],
	[0, -1, 0],
	[-1, 0, 0],
	[0, 0, -1],
];
const RIGHTS: Vector[] = [
	[1, 0, 0],
	[0, 0, -1],
	[1, 0, 0],
	[1, 0, 0],
	[0, 0, 1],
	[-1, 0, 0],
];
const DOWNS: Vector[] = [
	[0, 0, 1],
	[0, -1, 0],
	[0, -1, 0],
	[0, 0, -1],
	[0, -1, 0],
	[0, -1, 0],
];
const SLOT_NAME_ORDER = 'UDFBRL';
const ALL_LAYERS = [-1, 0, 1];
const SLICES: Record<string, number> = {M: 4, E: 3, S: 2};
const ROTATIONS: Record<string, number> = {x: 1, y: 0, z: 2};
const FACE_TURN = /^([URFDLB])(['2]?)$/;
const ANY_TURN = /^([URFDLBurfdlbMESxyz])(2'|'2|['2]?)$/;

function dot(a: Vector, b: Vector) {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function clockwise(v: Vector, axis: Vector): Vector {
	const along = dot(v, axis);
	return [
		v[1] * axis[2] - v[2] * axis[1] + axis[0] * along,
		v[2] * axis[0] - v[0] * axis[2] + axis[1] * along,
		v[0] * axis[1] - v[1] * axis[0] + axis[2] * along,
	];
}

function stickerKey(position: Vector, normal: Vector) {
	return [...position, ...normal].join(',');
}

const POSITIONS: Vector[] = [];
const STICKER_FACE: number[] = [];
const STICKER_INDEX = new Map<string, number>();

for (let face = 0; face < 6; face += 1) {
	for (let row = -1; row <= 1; row += 1) {
		for (let column = -1; column <= 1; column += 1) {
			const position = NORMALS[face].map(
				(n, axis) => n + column * RIGHTS[face][axis] + row * DOWNS[face][axis],
			) as Vector;
			STICKER_INDEX.set(stickerKey(position, NORMALS[face]), POSITIONS.length);
			POSITIONS.push(position);
			STICKER_FACE.push(face);
		}
	}
}

export const SOLVED_STATE: readonly number[] = STICKER_FACE;

export function selectStickers(test: (position: Vector, normal: Vector) => boolean) {
	return POSITIONS.flatMap((position, index) =>
		test(position, NORMALS[STICKER_FACE[index]]) ? [index] : [],
	);
}

function layerTurn(axisFace: number, layers: number[]) {
	const axis = NORMALS[axisFace];
	return POSITIONS.map((position, index) => {
		if (!layers.includes(dot(position, axis))) return index;
		return STICKER_INDEX.get(
			stickerKey(clockwise(position, axis), clockwise(NORMALS[STICKER_FACE[index]], axis)),
		)!;
	});
}

function permute(state: readonly number[], permutation: number[]) {
	const next = new Array<number>(state.length);
	for (let i = 0; i < state.length; i += 1) {
		next[permutation[i]] = state[i];
	}
	return next;
}

function powers(permutation: number[]) {
	const half = permutation.map((to) => permutation[to]);
	return [permutation, half, half.map((to) => permutation[to])];
}

const TURNS: Record<string, number[][]> = {};
for (let face = 0; face < 6; face += 1) {
	TURNS[FACES[face]] = powers(layerTurn(face, [1]));
	TURNS[FACES[face].toLowerCase()] = powers(layerTurn(face, [0, 1]));
}
for (const [name, face] of Object.entries(SLICES)) {
	TURNS[name] = powers(layerTurn(face, [0]));
}
for (const [name, face] of Object.entries(ROTATIONS)) {
	TURNS[name] = powers(layerTurn(face, ALL_LAYERS));
}

function quartersOf(suffix: string) {
	if (suffix.includes('2')) return 2;
	return suffix === "'" ? 3 : 1;
}

export function oppositeFace(face: number) {
	return NORMALS.findIndex((normal) => dot(normal, NORMALS[face]) === -1);
}

export const CUBE_ROTATIONS: number[][] = [POSITIONS.map((_, index) => index)];
for (const rotation of CUBE_ROTATIONS) {
	for (const name of Object.keys(ROTATIONS)) {
		const next = rotation.map((to) => TURNS[name][0][to]);
		if (!CUBE_ROTATIONS.some((known) => known.every((to, index) => to === next[index]))) {
			CUBE_ROTATIONS.push(next);
		}
	}
}

export function parseFaceTurn(turn: string): FaceTurn | null {
	const match = FACE_TURN.exec(turn);
	if (!match) return null;
	return {face: FACES.indexOf(match[1]), quarters: quartersOf(match[2])};
}

export function applyFaceTurn(state: readonly number[], turn: FaceTurn, inverse = false) {
	const quarters = inverse ? 4 - turn.quarters : turn.quarters;
	return permute(state, TURNS[FACES[turn.face]][quarters - 1]);
}

function parseAlgorithm(algorithm: string) {
	return algorithm
		.replace(/[()]/g, '')
		.split(/\s+/)
		.filter(Boolean)
		.map((turn) => {
			const match = ANY_TURN.exec(turn);
			if (!match) throw new Error(`Invalid move: ${turn}`);
			return {name: match[1], quarters: quartersOf(match[2])};
		});
}

export function algorithmFaceTurns(algorithm: string) {
	let state = SOLVED_STATE;
	const turns: string[] = [];
	function add(face: number, quarters: number) {
		const center = state[face * 9 + 4];
		turns.push(FACES[center] + ['', '', '2', "'"][quarters]);
	}
	for (const {name, quarters} of parseAlgorithm(algorithm)) {
		const face = FACES.indexOf(name.toUpperCase());
		if (face !== -1) {
			add(name === FACES[face] ? face : oppositeFace(face), quarters);
		} else if (name in SLICES) {
			add(SLICES[name], 4 - quarters);
			add(oppositeFace(SLICES[name]), quarters);
		}
		state = permute(state, TURNS[name][quarters - 1]);
	}
	return turns;
}

export function applyAlgorithm(state: readonly number[], algorithm: string, inverse = false) {
	const turns = parseAlgorithm(algorithm);
	if (inverse) turns.reverse();

	let next: readonly number[] = state;
	for (const {name, quarters} of turns) {
		next = permute(next, TURNS[name][(inverse ? 4 - quarters : quarters) - 1]);
	}
	return [...next];
}

export function isSolved(state: readonly number[], stickers?: number[]) {
	if (!stickers) return state.every((color, index) => color === STICKER_FACE[index]);
	return stickers.every((index) => state[index] === STICKER_FACE[index]);
}

function piecesWith(count: number) {
	const pieces = new Map<string, number[]>();
	POSITIONS.forEach((position, index) => {
		const key = position.join(',');
		pieces.set(key, [...(pieces.get(key) ?? []), index]);
	});
	return [...pieces.values()].filter((stickers) => stickers.length === count);
}

export const EDGES = piecesWith(2);
const CORNERS = piecesWith(3);
const CANONICAL_LAST_LAYER = POSITIONS.flatMap((position, index) =>
	position[1] === 1 ? [index] : [],
);
const TOP_CENTER = STICKER_INDEX.get(stickerKey(NORMALS[0], NORMALS[0]))!;
const TOP_ROTATIONS = ['', 'x', 'x2', "x'", 'z', "z'"].map((rotation) =>
	applyAlgorithm(
		POSITIONS.map((_, index) => index),
		rotation,
	),
);

function slotName(faces: number[]) {
	return faces
		.map((face) => FACES[face])
		.sort((a, b) => SLOT_NAME_ORDER.indexOf(a) - SLOT_NAME_ORDER.indexOf(b))
		.join('');
}

function buildLayout(base: number): BaseLayout {
	const top = oppositeFace(base);
	const facesOf = (stickers: number[]) => stickers.map((index) => STICKER_FACE[index]);
	const onBase = (stickers: number[]) => facesOf(stickers).includes(base);

	const cross = EDGES.filter(onBase).flat();
	const slots = CORNERS.filter(onBase).map((corner) => {
		const sides = facesOf(corner).filter((face) => face !== base);
		const edge = EDGES.find((stickers) =>
			facesOf(stickers).every((face) => sides.includes(face)),
		)!;
		return {name: slotName(sides), stickers: [...corner, ...edge]};
	});

	const fromCanonical = TOP_ROTATIONS.find(
		(rotation) => STICKER_FACE[rotation[TOP_CENTER]] === top,
	)!;
	const lastLayer = CANONICAL_LAST_LAYER.map((canonical) => fromCanonical[canonical]);

	return {
		base,
		top,
		cross,
		slots,
		firstTwoLayers: [...cross, ...slots.flatMap((slot) => slot.stickers)],
		topFace: lastLayer.filter((index) => STICKER_FACE[index] === top),
		topEdges: EDGES.flat().filter((index) => STICKER_FACE[index] === top),
		lastLayer,
		lastLayerSides: lastLayer.filter((index) => STICKER_FACE[index] !== top),
	};
}

export const BASE_LAYOUTS: BaseLayout[] = FACES.split('').map((_, base) => buildLayout(base));
