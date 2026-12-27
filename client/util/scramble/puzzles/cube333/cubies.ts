const FACES = 'URFDLB';
export const SOLVED = FACES.split('')
	.map((face) => face.repeat(9))
	.join('');

const CORNER_FACELET = [
	[8, 9, 20],
	[6, 18, 38],
	[0, 36, 47],
	[2, 45, 11],
	[29, 26, 15],
	[27, 44, 24],
	[33, 53, 42],
	[35, 17, 51],
];
const EDGE_FACELET = [
	[5, 10],
	[7, 19],
	[3, 37],
	[1, 46],
	[32, 16],
	[28, 25],
	[30, 43],
	[34, 52],
	[23, 12],
	[21, 41],
	[50, 39],
	[48, 14],
];

export function permutationParity(permutation: number[]): number {
	let parity = 0;
	for (let i = 0; i < permutation.length; i++) {
		for (let j = i + 1; j < permutation.length; j++) {
			if (permutation[i] > permutation[j]) {
				parity ^= 1;
			}
		}
	}
	return parity;
}

export function toFacelets({cp, co, ep, eo}: Cubies): string {
	const facelets = SOLVED.split('');

	for (let c = 0; c < 8; c++) {
		for (let n = 0; n < 3; n++) {
			facelets[CORNER_FACELET[c][(n + co[c]) % 3]] =
				FACES[Math.floor(CORNER_FACELET[cp[c]][n] / 9)];
		}
	}
	for (let e = 0; e < 12; e++) {
		for (let n = 0; n < 2; n++) {
			facelets[EDGE_FACELET[e][(n + eo[e]) % 2]] =
				FACES[Math.floor(EDGE_FACELET[ep[e]][n] / 9)];
		}
	}

	return facelets.join('');
}

export interface Cubies {
	cp: number[];
	co: number[];
	ep: number[];
	eo: number[];
}

function pieces(slots: number[][]) {
	const names = slots.map((slot) => slot.map((i) => SOLVED[i]).join(''));
	const variants = new Map<string, {id: number; orientation: number}>();
	names.forEach((name, id) => {
		for (let i = 0; i < name.length; i++) {
			const offset = name.length - i;
			variants.set(name.slice(offset) + name.slice(0, offset), {id, orientation: i});
		}
	});

	return (facelets: string) => {
		const permutation: number[] = [];
		const orientations: number[] = [];
		for (const slot of slots) {
			const name = slot.map((i) => facelets[i]).join('');
			const piece = variants.get(name);
			if (!piece || permutation.includes(piece.id)) {
				throw new Error('Invalid 3x3 piece');
			}
			permutation.push(piece.id);
			orientations.push(piece.orientation);
		}
		if (orientations.reduce((a, b) => a + b, 0) % slots[0].length) {
			throw new Error('Invalid 3x3 orientation');
		}
		return {permutation, orientations};
	};
}

const readCorners = pieces(CORNER_FACELET);
const readEdges = pieces(EDGE_FACELET);

export function readCube(facelets: string): Cubies {
	if (facelets.length !== 54 || [...FACES].some((face, i) => facelets[i * 9 + 4] !== face)) {
		throw new Error('Invalid 3x3 facelets');
	}
	const {permutation: cp, orientations: co} = readCorners(facelets);
	const {permutation: ep, orientations: eo} = readEdges(facelets);
	if (permutationParity(cp) !== permutationParity(ep)) {
		throw new Error('Invalid 3x3 parity');
	}
	return {cp, co, ep, eo};
}

const rings = ['FLBR', 'UBDF', 'URDL', 'FRBL', 'UFDB', 'ULDR'];

export const moves = rings.flatMap((ring, face) =>
	[1, 2, 3].map((power) => {
		const colors = SOLVED.split('');
		for (const slot of [...CORNER_FACELET, ...EDGE_FACELET]) {
			if (!slot.some((i) => SOLVED[i] === FACES[face])) continue;
			for (const i of slot) {
				const index = ring.indexOf(SOLVED[i]);
				if (index !== -1) colors[i] = ring[(index + 4 - power) % 4];
			}
		}
		return readCube(colors.join(''));
	}),
);

export function notation(path: number[], inverse = false) {
	const suffixes = inverse ? ["'", '2', ''] : ['', '2', "'"];
	const tokens = path.map((move) => FACES[Math.floor(move / 3)] + suffixes[move % 3]);
	return (inverse ? tokens.reverse() : tokens).join(' ');
}
function rotateSlots(slots: number[][]) {
	const labels = slots.map((slot) => slot.map((i) => FACES.indexOf(SOLVED[i])));
	const target = labels.map((faces) => {
		const rotated = faces.map((face) => (face % 3 === 2 ? face - 2 : face + 1));
		const id = labels.findIndex((candidate) =>
			rotated.every((side) => candidate.includes(side)),
		);
		return {id, offset: labels[id].indexOf(rotated[0])};
	});
	const base = slots[0].length;
	return (pieces: number[], orientations: number[]) => {
		const permutation: number[] = [];
		const turns: number[] = [];
		for (let i = 0; i < target.length; i++) {
			const place = target[i];
			const piece = target[pieces[i]];
			permutation[place.id] = piece.id;
			turns[place.id] = (orientations[i] + base + place.offset - piece.offset) % base;
		}
		return [permutation, turns];
	};
}

const rotateCorners = rotateSlots(CORNER_FACELET);
const rotateEdges = rotateSlots(EDGE_FACELET);

export function rotateFrame(cube: Cubies) {
	const [cp, co] = rotateCorners(cube.cp, cube.co);
	const [ep, eo] = rotateEdges(cube.ep, cube.eo);
	return {cp, co, ep, eo};
}

export function inverseCube({cp, co, ep, eo}: Cubies): Cubies {
	const corners = cp.map((_, i) => cp.indexOf(i));
	const edges = ep.map((_, i) => ep.indexOf(i));
	return {
		cp: corners,
		co: corners.map((i) => (3 - co[i]) % 3),
		ep: edges,
		eo: edges.map((i) => eo[i]),
	};
}
