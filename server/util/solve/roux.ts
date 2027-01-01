import {getDiagramStates} from '@/server/util/solve/ll_states';
import {
	algorithmFaceTurns,
	applyAlgorithm,
	applyFaceTurn,
	CUBE_ROTATIONS,
	FACES,
	FaceTurn,
	isSolved,
	oppositeFace,
	selectStickers,
	SOLVED_STATE,
} from '@/server/util/solve/turns';
import algorithms from '@/util/algorithms/algorithms';

const [UP, RIGHT, FRONT, DOWN, LEFT] = [0, 1, 2, 3, 4];
const SLICE_PAIR_MS = 100;
const SUFFIXES = ['', '', '2', "'"];

const isBlock = (y: number, z: number) => y <= 0 && (y !== 0 || z !== 0);
const LEFT_BLOCK = selectStickers(([x, y, z]) => x === -1 && isBlock(y, z));
const BLOCKS = selectStickers(([x, y, z]) => x !== 0 && isBlock(y, z));
const SIDE_LAYERS = selectStickers(([x]) => x !== 0);
const LINE = selectStickers(([x, y, z]) => x === 0 && y === -1 && z !== 0);
const TOP_CORNERS = selectStickers(([x, y, z]) => y === 1 && x !== 0 && z !== 0);
const TOP_CENTER = UP * 9 + 4;
const LSE_FACELETS = selectStickers(
	([x, y, z], normal) => normal[1] !== 0 && (x === 0 ? z !== 0 : y === 1 && z === 0),
);

const FACE_MAPS = CUBE_ROTATIONS.map((rotation) =>
	FACES.split('').map((_, face) => SOLVED_STATE[rotation[face * 9 + 4]]),
);
const COMPOSED = CUBE_ROTATIONS.map((first) =>
	CUBE_ROTATIONS.map((second) => {
		const both = first.map((to) => second[to]);
		return CUBE_ROTATIONS.findIndex((known) => known.every((to, i) => to === both[i]));
	}),
);
const INVERSES = COMPOSED.map((row) => row.indexOf(0));

function moveRotation(move: string) {
	const actual = algorithmFaceTurns(move).reduce(
		(state, turn) => applyAlgorithm(state, turn),
		[...SOLVED_STATE],
	);
	const seen = applyAlgorithm(SOLVED_STATE, move);
	return CUBE_ROTATIONS.findIndex((rotation) =>
		seen.every((color, i) => color === actual[rotation[i]]),
	);
}

function power(rotation: number, quarters: number) {
	let result = 0;
	for (let i = 0; i < quarters % 4; i++) result = COMPOSED[rotation][result];
	return result;
}

const SLICES = [
	{name: 'M', follows: LEFT, rotation: moveRotation('M')},
	{name: 'E', follows: DOWN, rotation: moveRotation('E')},
	{name: 'S', follows: FRONT, rotation: moveRotation('S')},
];
const WIDE_ROTATION = moveRotation('r');
const ROTATION_NAMES: string[] = [];
for (const first of ['', 'x', 'x2', "x'", 'z', "z'"]) {
	for (const second of ['', 'y', 'y2', "y'"]) {
		const name = [first, second].filter(Boolean).join(' ');
		ROTATION_NAMES[moveRotation(name)] ??= name;
	}
}

function colorsOf(frame: number) {
	const colors: number[] = [];
	FACE_MAPS[frame].forEach((actual, face) => (colors[actual] = face));
	return colors;
}

function look(state: readonly number[], frame: number, colors: number[]) {
	return CUBE_ROTATIONS[frame].map((position) => colors[state[position]]);
}

function matches(state: readonly number[], frame: number, colors: number[], stickers: number[]) {
	const positions = CUBE_ROTATIONS[frame];
	return stickers.every((i) => colors[state[positions[i]]] === SOLVED_STATE[i]);
}

function alignTop(view: number[], stickers: number[]) {
	for (let quarters = 0; quarters < 4; quarters++) {
		const turned = quarters ? applyFaceTurn(view, {face: UP, quarters}) : view;
		if (isSolved(turned, stickers)) return turned;
	}
	return null;
}

function edgesOriented(view: number[]) {
	const vertical = (color: number) => color === UP || color === DOWN;
	return vertical(view[TOP_CENTER]) && LSE_FACELETS.every((i) => vertical(view[i]));
}

function cornerPattern(view: number[]) {
	const colors: number[] = [];
	return TOP_CORNERS.map((i) => {
		if (view[i] === UP) return 'T';
		if (!colors.includes(view[i])) colors.push(view[i]);
		return colors.indexOf(view[i]);
	}).join('');
}

let cmllKeys: Map<string, string> | null = null;

function getCmllKeys() {
	if (cmllKeys) return cmllKeys;
	cmllKeys = new Map();
	for (const key of Object.keys(algorithms['3_cmll'])) {
		for (const view of getDiagramStates(key)) {
			const pattern = cornerPattern(view);
			if (!cmllKeys.has(pattern)) cmllKeys.set(pattern, key);
		}
	}
	return cmllKeys;
}

const ORIENTATIONS = CUBE_ROTATIONS.map((_, orientation) => ({
	colors: colorsOf(orientation),
	frames: [0, 1, 2, 3].map(
		(quarters) => COMPOSED[power(SLICES[0].rotation, quarters)][orientation],
	),
}));

export interface RouxMove {
	turn: string;
	end: number;
}

export interface RouxSolve {
	firstBlock: number;
	blocks: number;
	corners: number;
	sliceEdges: number;
	sideEdges: number;
	lineHeld: boolean;
	finalRun: number;
	cmllKey?: string;
	leftFace: string;
	rightFace: string;
	bottomFace: string;
	notation: () => {orientation: string; moves: RouxMove[]} | null;
}

export function findRouxSolve(
	states: number[][],
	faceTurns: FaceTurn[],
	times: number[],
): RouxSolve {
	const lastFace = faceTurns[faceTurns.length - 1].face;
	let finalRun = faceTurns.length - 1;
	while (finalRun > 0 && faceTurns[finalRun - 1].face === lastFace) finalRun--;
	const rank = ({blocks, corners}: {blocks: number; corners: number}) =>
		Math.min(corners, finalRun) * states.length + Math.min(blocks, finalRun);
	let best = {orientation: 0, firstBlock: Infinity, blocks: Infinity, corners: Infinity};

	ORIENTATIONS.forEach(({colors, frames}, orientation) => {
		const first = (from: number, test: (state: number[], frame: number) => boolean) => {
			let i = from;
			while (i < states.length - 1 && !frames.some((frame) => test(states[i], frame))) i++;
			return i;
		};
		const firstBlock = first(0, (state, frame) => matches(state, frame, colors, LEFT_BLOCK));
		const blocks = first(firstBlock, (state, frame) => matches(state, frame, colors, BLOCKS));
		const corners = first(
			blocks,
			(state, frame) =>
				matches(state, frame, colors, BLOCKS) &&
				!!alignTop(look(state, frame, colors), TOP_CORNERS),
		);
		const found = {orientation, firstBlock, blocks, corners};
		if (
			rank(found) < rank(best) ||
			(rank(found) === rank(best) && firstBlock < best.firstBlock)
		) {
			best = found;
		}
	});

	const {orientation, firstBlock, blocks, corners} = best;
	const {colors, frames} = ORIENTATIONS[orientation];
	const viewAt = (i: number) => {
		const frame = frames.find((candidate) => matches(states[i], candidate, colors, BLOCKS));
		return frame === undefined ? null : look(states[i], frame, colors);
	};
	const first = (from: number, test: (view: number[]) => boolean) => {
		let i = from;
		while (i < states.length - 1) {
			const view = viewAt(i);
			if (view && test(view)) break;
			i++;
		}
		return i;
	};
	const sliceEdges = first(corners, edgesOriented);
	const sideEdges = first(sliceEdges, (view) => !!alignTop(view, SIDE_LAYERS));
	const start = viewAt(blocks);
	const faces = FACE_MAPS[orientation];
	const cuts = [firstBlock, blocks, corners, sliceEdges, sideEdges];

	return {
		firstBlock,
		blocks,
		corners,
		sliceEdges,
		sideEdges,
		finalRun,
		lineHeld: [firstBlock, blocks].every((i) => matches(states[i], orientation, colors, LINE)),
		cmllKey: corners > blocks && start ? getCmllKeys().get(cornerPattern(start)) : undefined,
		leftFace: FACES[faces[LEFT]],
		rightFace: FACES[faces[RIGHT]],
		bottomFace: FACES[faces[DOWN]],
		notation: () => solverNotation(states, faceTurns, times, orientation, cuts),
	};
}

function sliceOf(frame: number, a: FaceTurn, b: FaceTurn) {
	if (b.face !== oppositeFace(a.face) || (a.quarters + b.quarters) % 4) return null;
	const names = FACE_MAPS[frame];
	for (const slice of SLICES) {
		const follows = names[slice.follows];
		if (follows !== a.face && follows !== b.face) continue;
		const quarters = 4 - (follows === a.face ? a : b).quarters;
		return {turn: slice.name + SUFFIXES[quarters], rotation: power(slice.rotation, quarters)};
	}
	return null;
}

function faceName(frame: number, turn: FaceTurn) {
	return FACES[FACE_MAPS[frame].indexOf(turn.face)] + SUFFIXES[turn.quarters];
}

interface AxisTurn {
	index: number;
	quarters: number;
	slice: boolean;
	own: boolean;
}

function pairSlices(faceTurns: FaceTurn[], from: number, to: number, anchor: number): AxisTurn[] {
	const total = (own: boolean) =>
		faceTurns
			.slice(from, to)
			.reduce((sum, turn) => sum + ((turn.face === anchor) === own ? turn.quarters : 0), 0) %
		4;
	if (total(true) && (total(true) + total(false)) % 4 === 0) {
		return [{index: to - 1, quarters: total(true), slice: true, own: true}];
	}

	const run: AxisTurn[] = [];
	const pending: AxisTurn[] = [];
	for (let index = from; index < to; index++) {
		const {face, quarters} = faceTurns[index];
		const own = face === anchor;
		const match = pending.findIndex(
			(other) => other.own !== own && (other.quarters + quarters) % 4 === 0,
		);
		if (match === -1) {
			pending.push({index, quarters, slice: false, own});
			continue;
		}
		pending.splice(match, 1);
		run.push({index, quarters: own ? quarters : 4 - quarters, slice: true, own: true});
	}
	return [...run, ...pending].sort((a, b) => a.index - b.index);
}

function solverNotation(
	states: number[][],
	faceTurns: FaceTurn[],
	times: number[],
	orientation: number,
	cuts: number[],
) {
	const {colors, frames} = ORIENTATIONS[orientation];
	const [firstBlock] = cuts;
	const anchored = frames.find((frame) => matches(states[firstBlock], frame, colors, LEFT_BLOCK));
	if (anchored === undefined) return null;
	const anchor = FACE_MAPS[anchored][LEFT];
	const opposite = oppositeFace(anchor);
	const onAxis = (turn: FaceTurn) => turn.face === anchor || turn.face === opposite;
	const wide = (quarters: number) => power(WIDE_ROTATION, quarters);

	let frame = anchored;
	const moves: RouxMove[] = [];
	for (let i = firstBlock - 1; i >= 0; i--) {
		const slice =
			i > 0 && times[i] - times[i - 1] <= SLICE_PAIR_MS
				? sliceOf(frame, faceTurns[i - 1], faceTurns[i])
				: null;
		if (slice) {
			frame = COMPOSED[INVERSES[slice.rotation]][frame];
			moves.push({turn: slice.turn, end: i + 1});
			i--;
		} else {
			moves.push({turn: faceName(frame, faceTurns[i]), end: i + 1});
		}
	}
	moves.reverse();
	const start = frame;

	frame = anchored;
	let block = anchored;
	for (let i = firstBlock; i < faceTurns.length;) {
		const limit = cuts.find((cut) => cut > i) ?? faceTurns.length;
		let end = i;
		while (end < limit && onAxis(faceTurns[end])) end++;
		if (end === i) {
			moves.push({turn: faceName(frame, faceTurns[i]), end: i + 1});
			i++;
			continue;
		}

		const run = pairSlices(faceTurns, i, end, anchor);
		const sum = (slice: boolean) =>
			run.reduce(
				(quarters, turn) =>
					quarters + (turn.own && turn.slice === slice ? turn.quarters : 0),
				0,
			);
		let held = frame !== block;
		if (!held && sum(false) % 4) {
			const next = faceTurns.slice(end).find((turn) => !onAxis(turn));
			const kept = COMPOSED[wide(sum(true))][frame];
			held =
				!!next &&
				FACE_MAPS[kept][UP] === next.face &&
				FACE_MAPS[COMPOSED[wide(sum(false))][kept]][UP] !== next.face;
		}

		for (const {index, quarters, slice, own} of run) {
			if (own) block = COMPOSED[wide(quarters)][block];
			if (slice || (own && !held)) frame = COMPOSED[wide(quarters)][frame];
			const name = slice ? 'M' : own ? (held ? 'L' : 'r') : 'R';
			const suffix = SUFFIXES[slice ? 4 - quarters : quarters];
			moves.push({turn: name + suffix, end: index + 1});
		}
		i = end;
	}

	const prefix = ROTATION_NAMES[start];
	const solved = applyAlgorithm(states[0], [prefix, ...moves.map(({turn}) => turn)].join(' '));
	if (solved.some((color, i) => color !== solved[i - (i % 9) + 4])) return null;
	return {orientation: prefix, moves};
}
