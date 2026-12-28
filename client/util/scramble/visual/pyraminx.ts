import {
	buildClockwisePermutation,
	buildTriangleStickers,
	createStickerLayout,
	Point,
	PuzzleVisual,
	simulateThirdTurns,
	Sticker,
	TriangleFace,
	Turn,
	Vec3,
} from '@/util/scramble/visual/geometry';

const H = Math.sqrt(3) / 2;
const GAP = 0.08;

const VERTICES: Record<string, Vec3> = {
	U: [0, 1, 0],
	L: [-Math.sqrt(2 / 3), -1 / 3, Math.sqrt(2) / 3],
	R: [Math.sqrt(2 / 3), -1 / 3, Math.sqrt(2) / 3],
	B: [0, -1 / 3, (-2 * Math.sqrt(2)) / 3],
};

const FACES: TriangleFace[] = [
	{
		color: 'G',
		front: true,
		net: [
			[1, 0],
			[0.5, H],
			[1.5, H],
		],
		vertices: [VERTICES.U, VERTICES.L, VERTICES.R],
	},
	{
		color: 'R',
		front: false,
		net: [
			[0, 0],
			[1, 0],
			[0.5, H],
		],
		vertices: [VERTICES.B, VERTICES.U, VERTICES.L],
	},
	{
		color: 'B',
		front: false,
		net: [
			[1, 0],
			[2, 0],
			[1.5, H],
		],
		vertices: [VERTICES.U, VERTICES.B, VERTICES.R],
	},
	{
		color: 'Y',
		front: false,
		net: [
			[0.5, H],
			[1.5, H],
			[1, 2 * H],
		],
		vertices: [VERTICES.L, VERTICES.R, VERTICES.B],
	},
];

const FRONT_CENTROID: Point = [1, (2 * H) / 3];

function buildStickers(): Sticker[] {
	const stickers: Sticker[] = [];

	for (const face of FACES) {
		const centroid: Point = [
			(face.net[0][0] + face.net[1][0] + face.net[2][0]) / 3,
			(face.net[0][1] + face.net[1][1] + face.net[2][1]) / 3,
		];
		const dx = centroid[0] - FRONT_CENTROID[0];
		const dy = centroid[1] - FRONT_CENTROID[1];
		const len = Math.hypot(dx, dy) || 1;
		const offset: Point = face.front ? [0, 0] : [(dx / len) * GAP, (dy / len) * GAP];

		stickers.push(...buildTriangleStickers(face, offset));
	}

	return stickers;
}

let cache: ReturnType<typeof buildModel>;

function getModel() {
	return (cache ??= buildModel());
}

function buildModel() {
	const stickers = buildStickers();
	const permutations: Record<string, number[]> = {};
	for (const name of Object.keys(VERTICES)) {
		const axis = VERTICES[name];
		const layer: Turn = {axis, threshold: 1 / 9};
		const tip: Turn = {axis, threshold: 5 / 9};
		permutations[name] = buildClockwisePermutation(stickers, layer, 3);
		permutations[name.toLowerCase()] = buildClockwisePermutation(stickers, tip, 3);
	}

	return {
		stickers,
		permutations,
		layout: createStickerLayout(stickers, {gap: 0.035, round: 0.012}),
	};
}

export function pyraminxFacelets(scramble: string) {
	return simulateThirdTurns(getModel(), scramble)?.join('') ?? null;
}

export function layoutPyraminx(scramble: string, frontFace = false): PuzzleVisual | null {
	const model = getModel();
	const colors = simulateThirdTurns(model, scramble);
	return colors ? model.layout(colors, frontFace) : null;
}
