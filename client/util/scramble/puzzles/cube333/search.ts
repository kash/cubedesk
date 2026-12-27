import {Cubies, inverseCube, moves, rotateFrame} from './cubies';
import {allTurns, buildTables, finishTurns, orientationId, permutationId} from './tables';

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
			),
	);
}

const nextTurn = successors(allTurns);
const nextFinish = successors(finishTurns);
let tables: ReturnType<typeof buildTables>;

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
	const {
		twist,
		flip,
		slice,
		twistDepth,
		flipDepth,
		corners,
		edges,
		middle,
		cornerDepth,
		edgeDepth,
	} = (tables ??= buildTables());
	const path: number[] = [];
	const first = allTurns.filter((i) => face[i] % 3 !== firstAxis);
	const startFinish = nextFinish[START].filter((i) => face[finishTurns[i]] % 3 !== firstAxis);

	function finish(c: number, e: number, m: number, left: number, last: number): boolean {
		search.nodes++;
		if (!left) return c === 0 && e === 0 && m === 0 && last % 3 !== lastAxis;
		for (const i of last === START ? startFinish : nextFinish[last]) {
			const nc = corners[c * finishTurns.length + i];
			const nm = middle[m * finishTurns.length + i];
			if (cornerDepth[nc * SLICE_ORDERS + nm] >= left) continue;
			const ne = edges[e * finishTurns.length + i];
			if (edgeDepth[ne * SLICE_ORDERS + nm] >= left) continue;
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
		const lower = cornerDepth[c * SLICE_ORDERS + m];
		if (lower > limit) return false;
		const e = order('ep', 0, 8);
		for (
			let depth = Math.max(lower, edgeDepth[e * SLICE_ORDERS + m]);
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
		for (const i of last === START ? first : nextTurn[last]) {
			const ns = slice.table[s * moves.length + i];
			const nt = twist[t * moves.length + i];
			if (twistDepth[nt * SLICE_POSITIONS + ns] >= left) continue;
			const nf = flip[f * moves.length + i];
			if (flipDepth[nf * SLICE_POSITIONS + ns] >= left) continue;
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
	const lower = Math.max(twistDepth[t * SLICE_POSITIONS + s], flipDepth[f * SLICE_POSITIONS + s]);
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
