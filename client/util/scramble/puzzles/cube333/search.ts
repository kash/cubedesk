import {Cubies, inverseCube, moves, rotateFrame} from './cubies';
import {
	allTurns,
	buildTables,
	finishTurns,
	NumericTables,
	orientationId,
	permutationId,
} from './tables';

const MAX_LENGTH = 21;
const TARGET_LENGTH = 19;
const SEARCH_BUDGET = 60000;
const MAX_FINISH = 12;
const SLICE_POSITIONS = 495;
const SLICE_ORDERS = 24;
const START = 6;
const face = moves.map((_, i) => Math.floor(i / 3));

interface Search {
	best: number[] | null;
	nodes: number;
}

function successors(turns: number[]) {
	return Array.from({length: START + 1}, (_, last) =>
		turns
			.map((_, i) => i)
			.filter(
				(i) => last === START || (face[turns[i]] !== last && face[turns[i]] !== last - 3),
			)
			.reduce((mask, i) => mask | (1 << i), 0),
	);
}

const nextTurn = successors(allTurns);
const nextFinish = successors(finishTurns);
let tables: ReturnType<typeof buildTables> | ReturnType<typeof packedTables>;

export function prepareSearch(cached?: NumericTables) {
	const compact = buildTables(cached);
	tables = compact;
	return compact.data;
}

export function prepareFastSearch() {
	tables = packedTables();
}

function packedTables() {
	const {slice, data} = buildTables();
	const {twist, flip, corners, edges, middle} = data;
	return {
		slice,
		packed: true,
		data: {
			twist,
			flip,
			corners,
			edges,
			middle,
			twistDepth: packMoves(data.twistDepth, twist, slice.table, moves.length),
			flipDepth: packMoves(data.flipDepth, flip, slice.table, moves.length),
			cornerDepth: packMoves(data.cornerDepth, corners, middle, finishTurns.length),
			edgeDepth: packMoves(data.edgeDepth, edges, middle, finishTurns.length),
		},
	};
}

function packMoves(depths: Uint8Array, a: Uint16Array, b: Uint16Array, width: number) {
	const packed = new Uint32Array(depths.length);
	const stride = b.length / width;
	for (let id = 0; id < depths.length; id++) {
		const x = Math.floor(id / stride) * width;
		const y = (id % stride) * width;
		const depth = depths[id];
		let closer = 0;
		let equal = 0;
		for (let i = 0; i < width; i++) {
			const next = depths[a[x + i] * stride + b[y + i]];
			closer |= Number(next < depth) << i;
			equal |= Number(next === depth) << i;
		}
		if (width === moves.length) {
			let improvingFaces = 0;
			for (let side = 0; side < 6; side++) {
				if (closer & (7 << (3 * side))) improvingFaces |= 1 << side;
			}
			packed[id] = (depth << 24) | (improvingFaces << 18) | (~equal & 0x3ffff);
		} else {
			packed[id] = (depth << 24) | ((closer | equal) << 10) | closer;
		}
	}
	return packed;
}

const faceTurns = Uint32Array.from({length: 64}, (_, faces) => {
	let mask = 0;
	for (let side = 0; side < 6; side++) {
		if (faces & (1 << side)) mask |= 7 << (3 * side);
	}
	return mask;
});

function orientMask(entry: number, left: number) {
	const depth = entry >>> 24;
	if (left >= depth + 2) return -1;
	const improving = faceTurns[(entry >>> 18) & 63];
	return left === depth ? entry & improving : ~entry | improving;
}

function finishMask(entry: number, left: number) {
	const depth = entry >>> 24;
	return left === depth ? entry : left === depth + 1 ? entry >>> 10 : -1;
}

function searchFrame(
	search: Search,
	cube: Cubies,
	rotation: number,
	inverse: boolean,
	restriction?: number,
) {
	const blockedAxis = restriction === undefined ? undefined : (restriction + rotation) % 3;
	const firstAxis = inverse ? undefined : blockedAxis;
	const lastAxis = inverse ? blockedAxis : undefined;
	const {data, slice, packed} = (tables ??= buildTables());
	const shift = packed ? 24 : 0;
	const {twist, flip, twistDepth, flipDepth, corners, edges, middle, cornerDepth, edgeDepth} =
		data;
	const path: number[] = [];
	function firstMoves(turns: number[]) {
		return turns.reduce(
			(mask, turn, i) => (face[turn] % 3 === firstAxis ? mask : mask | (1 << i)),
			0,
		);
	}
	const first = firstMoves(allTurns);
	const startFinish = firstMoves(finishTurns);

	function finish(c: number, e: number, m: number, left: number, last: number): boolean {
		search.nodes++;
		if (!left) return c === 0 && e === 0 && m === 0 && last % 3 !== lastAxis;
		let allowed = last === START ? startFinish : nextFinish[last];
		if (packed) {
			allowed &=
				finishMask(cornerDepth[c * SLICE_ORDERS + m], left) &
				finishMask(edgeDepth[e * SLICE_ORDERS + m], left);
		}
		for (; allowed; allowed &= allowed - 1) {
			const i = 31 - Math.clz32(allowed & -allowed);
			const nc = corners[c * finishTurns.length + i];
			const nm = middle[m * finishTurns.length + i];
			if (!packed && cornerDepth[nc * SLICE_ORDERS + nm] >= left) continue;
			const ne = edges[e * finishTurns.length + i];
			if (!packed && edgeDepth[ne * SLICE_ORDERS + nm] >= left) continue;
			const turn = finishTurns[i];
			path.push(turn);
			if (finish(nc, ne, nm, left - 1, face[turn])) return true;
			path.pop();
		}
		return false;
	}

	function order(key: 'cp' | 'ep', start: number, size: number) {
		const pieces = cube[key];
		const result = new Array<number>(size);
		for (let i = 0; i < size; i++) {
			let source = i + start;
			for (let j = path.length - 1; j >= 0; j--) {
				source = moves[path[j]][key][source];
			}
			result[i] = pieces[source] - start;
		}
		return permutationId(result);
	}

	function solvePermutations(last: number) {
		const limit = Math.min(
			MAX_FINISH,
			(search.best ? search.best.length - 1 : MAX_LENGTH) - path.length,
		);
		const c = order('cp', 0, 8);
		const m = order('ep', 8, 4);
		const lower = cornerDepth[c * SLICE_ORDERS + m] >>> shift;
		if (lower > limit) return false;
		const e = order('ep', 0, 8);
		for (
			let depth = Math.max(lower, edgeDepth[e * SLICE_ORDERS + m] >>> shift);
			depth <= limit;
			depth++
		) {
			if (!finish(c, e, m, depth, last)) continue;
			const result = path.map((i) => {
				const side = face[i];
				const original = side - (side % 3) + ((side + 3 - rotation) % 3);
				return original * 3 + (inverse ? 2 - (i % 3) : i % 3);
			});
			search.best = inverse ? result.reverse() : result;
			path.length -= depth;
			return search.best.length <= TARGET_LENGTH || search.nodes >= SEARCH_BUDGET;
		}
		return false;
	}

	function orient(t: number, f: number, s: number, left: number, last: number): boolean {
		search.nodes++;
		if (search.best && search.nodes >= SEARCH_BUDGET) return true;
		if (!left) return solvePermutations(last);
		let allowed = last === START ? first : nextTurn[last];
		if (packed) {
			allowed &=
				orientMask(twistDepth[t * SLICE_POSITIONS + s], left) &
				orientMask(flipDepth[f * SLICE_POSITIONS + s], left);
		}
		for (; allowed; allowed &= allowed - 1) {
			const i = 31 - Math.clz32(allowed & -allowed);
			const ns = slice.table[s * moves.length + i];
			const nt = twist[t * moves.length + i];
			if (!packed && twistDepth[nt * SLICE_POSITIONS + ns] >= left) continue;
			const nf = flip[f * moves.length + i];
			if (!packed && flipDepth[nf * SLICE_POSITIONS + ns] >= left) continue;
			if (left === 1 && path.length >= MAX_LENGTH - MAX_FINISH && finishTurns.includes(i))
				continue;
			path.push(i);
			if (orient(nt, nf, ns, left - 1, face[i])) return true;
			path.pop();
		}
		return false;
	}

	const t = orientationId(cube.co, 3);
	const f = orientationId(cube.eo, 2);
	const s = slice.id(cube.ep);
	const lower = Math.max(
		twistDepth[t * SLICE_POSITIONS + s] >>> shift,
		flipDepth[f * SLICE_POSITIONS + s] >>> shift,
	);
	return (depth: number) => depth >= lower && orient(t, f, s, depth, START);
}

export function solve(cube: Cubies, restrictedAxis?: number) {
	const search: Search = {best: null, nodes: 0};
	const frames: ReturnType<typeof searchFrame>[] = [];
	for (let i = 0; i < 3; i++) {
		frames.push(searchFrame(search, cube, i, false, restrictedAxis));
		frames.push(searchFrame(search, inverseCube(cube), i, true, restrictedAxis));
		if (i < 2) cube = rotateFrame(cube);
	}
	for (let depth = 0; depth <= MAX_LENGTH; depth++) {
		for (const visit of frames) {
			if (visit(depth) && search.best) return search.best;
		}
	}
	throw new Error('Could not solve 3x3 within the scramble length limit');
}
