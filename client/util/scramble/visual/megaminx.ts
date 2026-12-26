import {
	applyPermutation,
	buildClockwisePermutation,
	buildVisual,
	Point,
	PuzzleVisual,
	rotate,
	Sticker,
	Vec3,
} from '@/util/scramble/visual/geometry';

const STEP = (2 * Math.PI) / 5;
const FOLD = Math.acos(1 / Math.sqrt(5));
const APOTHEM = Math.cos(STEP / 2);
const FACE_DISTANCE = APOTHEM / Math.tan(FOLD / 2);
const LAYER = (FACE_DISTANCE * (1 + Math.cos(FOLD))) / 2;
const SPACING = 2 * APOTHEM + 0.09;
const HALF_OFFSET: Point = [2 * (SPACING + 1) * Math.sin(STEP) + 0.2, SPACING * (1 - APOTHEM)];

const FACES = [
	{color: 'W', opposite: 'S', angle: null},
	{color: 'darkGreen', opposite: 'lime', angle: 0},
	{color: 'P', opposite: 'pink', angle: STEP},
	{color: 'Y', opposite: 'cream', angle: 2 * STEP},
	{color: 'B', opposite: 'sky', angle: 3 * STEP},
	{color: 'R', opposite: 'O', angle: 4 * STEP},
];

function facePolygons(pointUp: boolean): Point[][] {
	const outer = Array.from({length: 5}, (_, i): Point => {
		const angle = i * STEP + (pointUp ? 0 : Math.PI);
		return [Math.sin(angle), -Math.cos(angle)];
	});
	const inner = outer.map(([x, y]): Point => [x / 2, y / 2]);
	const cut = 0.5 / (2 * (1 - Math.cos(STEP)));
	function towards([x, y]: Point, [u, v]: Point): Point {
		return [x + cut * (u - x), y + cut * (v - y)];
	}

	const polygons = [inner];
	for (let i = 0; i < 5; i++) {
		const next = (i + 1) % 5;
		const left = towards(outer[i], outer[(i + 4) % 5]);
		const right = towards(outer[i], outer[next]);
		polygons.push([outer[i], right, inner[i], left]);
		polygons.push([right, towards(outer[next], outer[i]), inner[next], inner[i]]);
	}
	return polygons;
}

function fold([x, y]: Point, angle: number | null): Vec3 {
	const flat: Vec3 = [x, -y, FACE_DISTANCE];
	return angle === null ? flat : rotate(flat, [Math.cos(angle), -Math.sin(angle), 0], FOLD);
}

function opposite([x, y, z]: Vec3): Vec3 {
	return [-x, -y, -z];
}

function buildStickers(): Sticker[] {
	const stickers: Sticker[] = [];
	for (const face of FACES) {
		const {angle} = face;
		const dx = angle === null ? 0 : -SPACING * Math.sin(angle);
		const dy = angle === null ? 0 : SPACING * Math.cos(angle);
		for (const piece of facePolygons(angle === null)) {
			const x = piece.reduce((sum, p) => sum + p[0], 0) / piece.length;
			const y = piece.reduce((sum, p) => sum + p[1], 0) / piece.length;
			const center = fold([x, y], angle);
			const polygon = piece.map(([u, v]): Point => [u + dx, v + dy]);
			stickers.push({center, polygon, color: face.color, front: angle === 0});
			stickers.push({
				center: opposite(center),
				polygon: polygon.map(([u, v]) => [HALF_OFFSET[0] + u, HALF_OFFSET[1] - v]),
				color: face.opposite,
				front: false,
			});
		}
	}
	return stickers;
}

function buildModel() {
	const stickers = buildStickers();
	const up: Vec3 = [0, 0, 1];
	const left = fold([0, 0], STEP);
	const permutations = new Map<string, number[]>();

	function addTurn(move: string, inverse: string, axis: Vec3, threshold: number, turns: 1 | 2) {
		const step = buildClockwisePermutation(stickers, {axis, threshold}, 5);
		const forward = turns === 2 ? step.map((target) => step[target]) : step;
		const backward: number[] = [];
		forward.forEach((target, source) => {
			backward[target] = source;
		});
		permutations.set(move, forward);
		permutations.set(inverse, backward);
	}

	addTurn('U', "U'", up, LAYER, 1);
	addTurn('D++', 'D--', opposite(up), -LAYER, 2);
	addTurn('R++', 'R--', opposite(left), -LAYER, 2);
	return {stickers, permutations};
}

let model: ReturnType<typeof buildModel> | undefined;

export function layoutMegaminx(scramble: string, frontFace = false): PuzzleVisual | null {
	const {stickers, permutations} = (model ??= buildModel());
	let colors = stickers.map((sticker) => sticker.color);

	for (const token of scramble.split(/\s+/).filter(Boolean)) {
		const permutation = permutations.get(token);
		if (!permutation) {
			return null;
		}
		colors = applyPermutation(colors, permutation);
	}

	const polygons = stickers.flatMap((sticker, index) =>
		frontFace && !sticker.front ? [] : [{points: sticker.polygon, color: colors[index]}],
	);
	return buildVisual(polygons, {gap: 0.045, round: 0.025});
}
