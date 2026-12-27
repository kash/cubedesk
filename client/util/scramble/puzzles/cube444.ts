import {solveCube333Facelets} from '@/util/scramble/puzzles/cube333';
import {Random} from '@/util/scramble/random';
import {
	axisMask,
	finishCenters,
	oppositeCenters,
	phase2,
	phase3,
	splitCenters,
} from './cube444/centers';
import {
	applyMoves,
	Cube,
	faces,
	invert,
	Move,
	moves,
	nearSolvedStates,
	randomCube,
	reduceTo333,
	successors,
} from './cube444/cube';
import {edgeDistances, pairedOrbits, turnLinks} from './cube444/edges';

const MAX_SAMPLE_ATTEMPTS = 16;
const MAX_GROUP_DEPTH = 12;
const MAX_SPLIT_DEPTH = 13;
const MAX_PAIRING_DEPTH = 17;
const OPPOSITE_GROUPS = 2000;
const SPLIT_ATTEMPTS = 150;
const PAIRING_ATTEMPTS = 36;

function initialize() {
	return {
		excluded: nearSolvedStates(),
		first: oppositeCenters(),
		second: splitCenters(),
		third: finishCenters(),
		edges: edgeDistances(),
		next1: successors(moves),
		next2: successors(phase2),
		next3: successors(phase3),
	};
}

type Tables = ReturnType<typeof initialize>;
let tables: Tables;

interface Candidate {
	path: Move[];
	state: number;
	estimate: number;
}

interface Pairing extends Candidate {
	links: Uint8Array;
}

function cheapest(a: Candidate, b: Candidate) {
	return a.estimate - b.estimate;
}

function* attempts<T extends Candidate>(candidates: T[], maxDepth: number) {
	const maxLength = Math.max(...candidates.map(({path}) => path.length)) + maxDepth;
	for (let length = candidates[0].estimate; length <= maxLength; length++) {
		for (const candidate of candidates) {
			if (candidate.estimate > length) {
				break;
			}
			const {path} = candidate;
			const remaining = length - path.length;
			if (remaining <= maxDepth) {
				yield {candidate, remaining, last: path[path.length - 1]?.id ?? moves.length};
			}
		}
	}
}

function groupOpposites(cube: Cube, {first, second, next1}: Tables) {
	const results: Candidate[] = [];
	const path: Move[] = [];
	const masks = [0, 1, 2].map((axis) => axisMask(cube.centers, axis));

	function search(mask: number, remaining: number, last: number): boolean {
		if (first.steps(mask) === 0) {
			if (remaining) {
				return false;
			}
			const centers = applyMoves(cube.centers, path, 'centers');
			const wingParity = path.reduce((bit, move) => bit ^ move.wingParity, cube.wingParity);
			const state = second.state(centers, wingParity);
			results.push({path: path.slice(), state, estimate: path.length + second.steps[state]});
			return results.length >= OPPOSITE_GROUPS;
		}
		for (const move of next1[last]) {
			const next = first.turn(mask, move.id);
			if (first.steps(next) >= remaining) {
				continue;
			}
			path.push(move);
			if (search(next, remaining - 1, move.id)) {
				return true;
			}
			path.pop();
		}
		return false;
	}

	for (let depth = Math.min(...masks.map(first.steps)); depth <= MAX_GROUP_DEPTH; depth++) {
		if (masks.some((mask) => first.steps(mask) <= depth && search(mask, depth, moves.length))) {
			break;
		}
	}
	if (!results.length) {
		throw new Error('Could not group opposite 4x4 centers');
	}
	return results.sort(cheapest).slice(0, SPLIT_ATTEMPTS);
}

function separateWings(cube: Cube, candidates: Candidate[], {second, third, edges, next2}: Tables) {
	const results: Pairing[] = [];
	const path: Move[] = [];
	const wings: number[][] = [];

	function collect(current: number[], sources?: number[]) {
		const match = pairedOrbits(current, sources);
		if (!match) {
			return false;
		}
		const centers = applyMoves(cube.centers, path, 'centers');
		const cornerParity = path.reduce(
			(bit, move) => bit ^ Number(move.turns !== 2),
			cube.cornerParity,
		);
		const state = third.state(centers, cornerParity ^ match.parity);
		const estimate = path.length + Math.max(third.steps[state], edges.steps(match.links));
		results.push({path: path.slice(), state, links: match.links, estimate});
		return results.length >= PAIRING_ATTEMPTS;
	}

	function search(state: number, remaining: number, last: number): boolean {
		if (!remaining) {
			return collect(wings[path.length]);
		}
		const current = wings[path.length];
		const next = (wings[path.length + 1] ??= new Array<number>(24));
		for (const move of next2[last]) {
			const moved = second.turn(state, move.id);
			if (second.steps[moved] >= remaining) {
				continue;
			}
			if (remaining === 1) {
				path.push(move);
				if (collect(current, move.wings)) return true;
				path.pop();
				continue;
			}
			for (let i = 0; i < 24; i++) {
				next[i] = current[move.wings[i]];
			}
			path.push(move);
			if (search(moved, remaining - 1, move.id)) {
				return true;
			}
			path.pop();
		}
		return false;
	}

	for (const {candidate, remaining, last} of attempts(candidates, MAX_SPLIT_DEPTH)) {
		path.length = 0;
		path.push(...candidate.path);
		wings[path.length] = applyMoves(cube.wings, path, 'wings');
		if (search(candidate.state, remaining, last)) {
			break;
		}
	}
	if (!results.length) {
		throw new Error('Could not separate 4x4 wings');
	}
	return results.sort(cheapest);
}

function pairWings(candidates: Pairing[], {third, edges, next3}: Tables) {
	const path: Move[] = [];
	const stack: Uint8Array[] = [];

	function search(links: Uint8Array, state: number, remaining: number, last: number): boolean {
		if (!remaining) {
			return true;
		}
		const next = (stack[remaining] ??= new Uint8Array(12));
		for (const move of next3[last]) {
			const moved = third.turn(state, move.id);
			if (third.steps[moved] >= remaining) {
				continue;
			}
			if (edges.steps(links, move.id) >= remaining) {
				continue;
			}
			turnLinks(links, move.id, next);
			path.push(move);
			if (search(next, moved, remaining - 1, move.id)) {
				return true;
			}
			path.pop();
		}
		return false;
	}

	for (const {candidate, remaining, last} of attempts(candidates, MAX_PAIRING_DEPTH)) {
		if (search(candidate.links, candidate.state, remaining, last)) {
			return [...candidate.path, ...path];
		}
	}
	throw new Error('Could not pair 4x4 wings');
}

export function generateCube444(random: Random): {scramble: string; facelets: string} {
	tables ??= initialize();
	for (let attempt = 0; attempt < MAX_SAMPLE_ATTEMPTS; attempt++) {
		const cube = randomCube(random);
		const facelets = cube.stickers.map((color) => faces[color]).join('');
		if (tables.excluded.has(facelets)) {
			continue;
		}
		const groups = groupOpposites(cube, tables);
		const candidates = separateWings(cube, groups, tables);
		const path = pairWings(candidates, tables);
		const reduced = reduceTo333(applyMoves(cube.stickers, path, 'stickers'));
		const finish = solveCube333Facelets(reduced.facelets);
		return {
			scramble: invert(path, finish, reduced.frame),
			facelets,
		};
	}
	throw new Error('The random source repeatedly returned solved or one-move 4x4 states');
}
