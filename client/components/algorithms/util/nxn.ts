export type Vec = [number, number, number];
export type Sticker = {p: Vec; n: Vec; c: Face};
export type Cube = {size: number; stickers: Sticker[]};
export type Face = 'U' | 'D' | 'R' | 'L' | 'F' | 'B';
export type Move = {
	face: Face;
	layers: number[];
	amount: number;
	rotation: boolean;
	inner: boolean;
};

export const FACES: Record<Face, {axis: number; sign: number}> = {
	U: {axis: 1, sign: 1},
	D: {axis: 1, sign: -1},
	R: {axis: 0, sign: 1},
	L: {axis: 0, sign: -1},
	F: {axis: 2, sign: 1},
	B: {axis: 2, sign: -1},
};

function rotate(v: Vec, axis: number, quarterTurns: number): Vec {
	let [x, y, z] = v;
	const turns = ((quarterTurns % 4) + 4) % 4;
	for (let i = 0; i < turns; i++) {
		if (axis === 0) [y, z] = [-z, y];
		else if (axis === 1) [x, z] = [z, -x];
		else [x, y] = [-y, x];
	}
	return [x, y, z];
}

export function solvedCube(size: number): Cube {
	const stickers: Sticker[] = [];
	for (const face of Object.keys(FACES) as Face[]) {
		const {axis, sign} = FACES[face];
		const [first, second] = [0, 1, 2].filter((i) => i !== axis);
		for (let a = 1 - size; a < size; a += 2) {
			for (let b = 1 - size; b < size; b += 2) {
				const p: Vec = [0, 0, 0];
				p[axis] = sign * (size - 1);
				p[first] = a;
				p[second] = b;
				const n: Vec = [0, 0, 0];
				n[axis] = sign;
				stickers.push({p, n, c: face});
			}
		}
	}
	return {size, stickers};
}

export function tokens(alg: string) {
	return alg
		.replace(/[()[\]]/g, ' ')
		.replace(/[’`]/g, "'")
		.split(/\s+/)
		.filter(Boolean);
}

export function parseMove(token: string, size: number): Move {
	const match = token.match(/^(\d*)([URFDLBurfdlbxyz])(w?)(2?)('?)$/);
	if (!match) throw new Error(`Unsupported move ${token}`);
	const [, prefix, letter, wide, double, prime] = match;
	const amount = (double ? 2 : 1) * (prime ? -1 : 1);
	if ('xyz'.includes(letter)) {
		const face = ({x: 'R', y: 'U', z: 'F'} as const)[letter as 'x' | 'y' | 'z'];
		const layers = Array.from({length: size}, (_, i) => i + 1);
		return {face, layers, amount, rotation: true, inner: false};
	}
	const face = letter.toUpperCase() as Face;
	const depth = prefix ? Number(prefix) : 2;
	if (wide) {
		const layers = Array.from({length: depth}, (_, i) => i + 1);
		return {face, layers, amount, rotation: false, inner: false};
	}
	if (letter !== face || prefix)
		return {face, layers: [depth], amount, rotation: false, inner: true};
	return {face, layers: [1], amount, rotation: false, inner: false};
}

export function applyAlg(cube: Cube, alg: string): Cube {
	let stickers = cube.stickers;
	for (const token of tokens(alg)) {
		const {face, layers, amount} = parseMove(token, cube.size);
		const {axis, sign} = FACES[face];
		const coords = new Set(layers.map((layer) => sign * (cube.size + 1 - 2 * layer)));
		const turns = -sign * amount;
		stickers = stickers.map((s) =>
			coords.has(s.p[axis])
				? {p: rotate(s.p, axis, turns), n: rotate(s.n, axis, turns), c: s.c}
				: s,
		);
	}
	return {size: cube.size, stickers};
}

export function invertAlg(alg: string) {
	return tokens(alg)
		.reverse()
		.map((token) => {
			if (token.endsWith("'")) return token.slice(0, -1);
			if (/[A-Za-z]2$/.test(token)) return token;
			return `${token}'`;
		})
		.join(' ');
}

export function stickerKey(p: Vec, n: Vec) {
	return `${p.join(',')}|${n.join(',')}`;
}

export function colorMap(cube: Cube) {
	return new Map(cube.stickers.map((s) => [stickerKey(s.p, s.n), s.c]));
}

export function signature(cube: Cube) {
	const colors = colorMap(cube);
	return [...colors.keys()]
		.sort()
		.map((key) => colors.get(key))
		.join('');
}

export function lastLayerOnly(cube: Cube) {
	const solved = colorMap(solvedCube(cube.size));
	const top = cube.size - 1;
	return cube.stickers.every((s) => s.p[1] === top || solved.get(stickerKey(s.p, s.n)) === s.c);
}

export function lastLayerOriented(cube: Cube) {
	return cube.stickers.every((s) => s.n[1] !== 1 || s.c === 'U');
}

export type IsometricFaces = Record<'U' | 'F' | 'R', string[]>;

export function getIsometricFaces(
	size: number,
	getColor: (p: Vec, n: Vec) => string,
): IsometricFaces {
	const outer = size - 1;
	const coord = (i: number) => 1 - size + 2 * i;
	const faces: IsometricFaces = {U: [], F: [], R: []};
	for (let row = 0; row < size; row++) {
		for (let col = 0; col < size; col++) {
			faces.U.push(getColor([coord(col), outer, coord(row)], [0, 1, 0]));
			faces.F.push(getColor([coord(col), -coord(row), outer], [0, 0, 1]));
			faces.R.push(getColor([outer, -coord(row), -coord(col)], [1, 0, 0]));
		}
	}
	return faces;
}
