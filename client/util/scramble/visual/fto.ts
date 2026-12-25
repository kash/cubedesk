import {
	applyPermutation,
	buildClockwisePermutation,
	buildTriangleStickers,
	buildVisual,
	Point,
	PuzzleVisual,
	Sticker,
	TriangleFace,
	Vec3,
} from '@/util/scramble/visual/geometry';

const FACE_GAP = 0.06;
const HALF_GAP = 0.3;
const LAYER_THRESHOLD = Math.sqrt(6) / 9;

const FRONT: Vec3 = [0, 0, Math.SQRT2];
const BACK: Vec3 = [0, 0, -Math.SQRT2];
const TOP_LEFT: Vec3 = [-1, 1, 0];
const TOP_RIGHT: Vec3 = [1, 1, 0];
const BOTTOM_RIGHT: Vec3 = [1, -1, 0];
const BOTTOM_LEFT: Vec3 = [-1, -1, 0];

const SQUARE: Point[] = [
	[0, 0],
	[2, 0],
	[2, 2],
	[0, 2],
];
const SQUARE_CENTER: Point = [1, 1];

const HALVES: {
	front: boolean;
	apex: Vec3;
	ring: Vec3[];
	faces: {name: string; color: string}[];
}[] = [
	{
		front: true,
		apex: FRONT,
		ring: [TOP_LEFT, TOP_RIGHT, BOTTOM_RIGHT, BOTTOM_LEFT],
		faces: [
			{name: 'U', color: 'W'},
			{name: 'R', color: 'R'},
			{name: 'F', color: 'G'},
			{name: 'L', color: 'P'},
		],
	},
	{
		front: false,
		apex: BACK,
		ring: [TOP_RIGHT, TOP_LEFT, BOTTOM_LEFT, BOTTOM_RIGHT],
		faces: [
			{name: 'B', color: 'B'},
			{name: 'BL', color: 'O'},
			{name: 'D', color: 'Y'},
			{name: 'BR', color: 'S'},
		],
	},
];

function buildFaces(): {name: string; face: TriangleFace; offset: Point}[] {
	return HALVES.flatMap((half, halfIndex) => {
		const shift = halfIndex * (2 + HALF_GAP);

		return half.faces.map(({name, color}, i) => {
			const next = (i + 1) % 4;
			const edgeMid: Point = [
				(SQUARE[i][0] + SQUARE[next][0]) / 2,
				(SQUARE[i][1] + SQUARE[next][1]) / 2,
			];

			return {
				name,
				face: {
					color,
					front: half.front,
					net: [SQUARE[i], SQUARE[next], SQUARE_CENTER],
					vertices: [half.ring[i], half.ring[next], half.apex],
				},
				offset: [
					shift + (edgeMid[0] - SQUARE_CENTER[0]) * FACE_GAP,
					(edgeMid[1] - SQUARE_CENTER[1]) * FACE_GAP,
				],
			};
		});
	});
}

let cache: {stickers: Sticker[]; permutations: Record<string, number[]>} | null = null;

function getModel() {
	if (cache) {
		return cache;
	}

	const stickers: Sticker[] = [];
	const axes: Record<string, Vec3> = {};
	for (const {name, face, offset} of buildFaces()) {
		stickers.push(...buildTriangleStickers(face, offset));
		axes[name] = [0, 1, 2].map(
			(n) => face.vertices[0][n] + face.vertices[1][n] + face.vertices[2][n],
		) as Vec3;
	}

	const permutations: Record<string, number[]> = {};
	for (const name of Object.keys(axes)) {
		permutations[name] = buildClockwisePermutation(
			stickers,
			{axis: axes[name], threshold: LAYER_THRESHOLD},
			3,
		);
	}

	cache = {stickers, permutations};
	return cache;
}

export function layoutFto(scramble: string, frontFace = false): PuzzleVisual | null {
	const {stickers, permutations} = getModel();
	let colors = stickers.map((sticker) => sticker.color);

	for (const token of scramble.split(/\s+/).filter(Boolean)) {
		const match = token.match(/^(BR|BL|[UFRLDB])(2?)('?)$/);
		if (!match) {
			return null;
		}

		const permutation = permutations[match[1]];
		const turns = (match[2] ? 2 : 1) * (match[3] ? 2 : 1);
		for (let i = 0; i < turns % 3; i++) {
			colors = applyPermutation(colors, permutation);
		}
	}

	const polygons = stickers
		.map((sticker, index) => ({
			points: sticker.polygon,
			color: colors[index],
			front: sticker.front,
		}))
		.filter((polygon) => !frontFace || polygon.front)
		.map(({points, color}) => ({points, color}));

	return buildVisual(polygons, {gap: 0.05, round: 0.018});
}
