import {generateScramble} from '@/util/scramble/generate';
import {generateBigCube} from '@/util/scramble/puzzles/bigcube';
import {generateClock} from '@/util/scramble/puzzles/clock';
import {generateCube222, solveCube222In} from '@/util/scramble/puzzles/cube222';
import {generateCube333, generateCube333Blind} from '@/util/scramble/puzzles/cube333';
import {generateCube444} from '@/util/scramble/puzzles/cube444';
import {generateMegaminx} from '@/util/scramble/puzzles/megaminx';
import {generatePyraminx, solvePyraminxIn} from '@/util/scramble/puzzles/pyraminx';
import {generateSkewb, solveSkewbIn} from '@/util/scramble/puzzles/skewb';
import {generateSquare1} from '@/util/scramble/puzzles/square1';
import {createSeededRandom, Random} from '@/util/scramble/random';
import {
	applyCubeMoves,
	applyPyraminxScramble,
	applySkewbScramble,
	applySquare1Scramble,
	cubeFacelets,
	cubeRotations,
	toCube222State,
} from '@/util/scramble/test_models';
import Cube from 'cubejs';

const EVENTS = [
	'222',
	'333',
	'333bl',
	'444',
	'555',
	'666',
	'777',
	'pyram',
	'skewb',
	'sq1',
	'clock',
	'minx',
	'fto',
];
const SOLVED_333 = cubeFacelets(applyCubeMoves(3, ''));

function seeds(count: number, label: string) {
	return Array.from({length: count}, (_, i) => createSeededRandom(`${label}:${i}`));
}

function moves(scramble: string): string[] {
	return scramble.split(' ').filter(Boolean);
}

describe('generateScramble', () => {
	it.each(EVENTS)('gives the same %s scramble for the same seed', (event) => {
		const first = generateScramble(event, 'match-1:0');

		expect(first).not.toBe('');
		expect(generateScramble(event, 'match-1:0')).toBe(first);
		expect(generateScramble(event, 'match-1:1')).not.toBe(first);
		expect(generateScramble(event, 'match-2:0')).not.toBe(first);
	});

	it('gives different scrambles without a seed', () => {
		expect(generateScramble('333')).not.toBe(generateScramble('333'));
	});

	it('returns nothing for an unknown event', () => {
		expect(generateScramble('toString')).toBe('');
		expect(generateScramble('redi')).toBe('');
	});
});

describe('random-position scrambles reach the position they were generated from', () => {
	it('2x2', () => {
		for (const random of seeds(15, '222')) {
			const {scramble, state} = generateCube222(random);

			expect(moves(scramble)).toHaveLength(11);
			expect(toCube222State(applyCubeMoves(2, scramble))).toEqual(state);
			expect(solveCube222In(state, 3)).toBeNull();
			expect(solveCube222In(state, 11)).not.toBeNull();
		}
	});

	it('3x3', () => {
		const oneMoveAway = 'RUFLDB'
			.split('')
			.flatMap((face) => [face, `${face}2`, `${face}'`])
			.map((move) => cubeFacelets(applyCubeMoves(3, move)));

		for (const random of seeds(20, '333')) {
			const {scramble, facelets} = generateCube333(random);
			const cube = new Cube();
			cube.move(scramble);

			expect(moves(scramble).length).toBeLessThanOrEqual(21);
			expect(cubeFacelets(applyCubeMoves(3, scramble))).toBe(facelets);
			expect(cube.asString()).toBe(facelets);
			expect([SOLVED_333, ...oneMoveAway]).not.toContain(facelets);
		}
	});

	it('3x3 blindfolded', () => {
		const orientations = new Map<string, string>();

		for (let index = 0; index < 24; index++) {
			const seeded = createSeededRandom(`333bl:${index}`);
			let first = true;
			const random: Random = {
				int(max) {
					if (first) {
						first = false;
						return index;
					}
					return seeded.int(max);
				},
			};

			const {scramble, facelets, orientation} = generateCube333Blind(random);
			const turns = moves(scramble).slice(0, moves(scramble).length - orientation.length);

			expect(moves(scramble).slice(turns.length)).toEqual(orientation);
			expect(turns.length).toBeLessThanOrEqual(21);
			expect(turns.every((move) => /^[RUFLDB][2']?$/.test(move))).toBe(true);
			expect(orientation.every((move) => /^[RUF]w[2']?$/.test(move))).toBe(true);
			expect(cubeFacelets(applyCubeMoves(3, turns.join(' ')))).toBe(facelets);

			if (orientation.length) {
				const lastAxis = 'RUFLDB'.indexOf(turns[turns.length - 1][0]) % 3;
				expect(lastAxis).not.toBe('RUF'.indexOf(orientation[0][0]));
			}

			const rotated = applyCubeMoves(3, orientation.join(' '));
			orientations.set(orientation.join(' '), rotated.map((face) => face[1][1]).join(''));
		}

		expect(orientations.size).toBe(24);
		expect(new Set(orientations.values()).size).toBe(24);
	});

	it('4x4', () => {
		const rotations = cubeRotations();
		expect(rotations).toHaveLength(24);

		for (const random of seeds(6, '444')) {
			const {scramble, facelets} = generateCube444(random);
			const reached = rotations.map((rotation) =>
				cubeFacelets(applyCubeMoves(4, `${scramble} ${rotation}`)),
			);

			expect(moves(scramble).every((move) => /^[RUFLDB]w?[2']?$/.test(move))).toBe(true);
			expect(facelets).toHaveLength(96);
			expect(reached).toContain(facelets);
		}
	});

	it('Pyraminx', () => {
		for (const random of seeds(60, 'pyram')) {
			const {scramble, state} = generatePyraminx(random);
			const turns = moves(scramble);
			const tips = turns.filter((move) => /^[ulrb]'?$/.test(move));

			expect(turns.slice(0, 11).every((move) => /^[ULRB]'?$/.test(move))).toBe(true);
			expect(turns.slice(11)).toEqual(tips);
			expect(new Set(tips.map((move) => move[0])).size).toBe(tips.length);
			expect(applyPyraminxScramble(scramble)).toEqual(state);
			expect(solvePyraminxIn(state, 5, random)).toBeNull();
		}
	});

	it('Skewb', () => {
		for (const random of seeds(60, 'skewb')) {
			const {scramble, state} = generateSkewb(random);

			expect(moves(scramble)).toHaveLength(11);
			expect(moves(scramble).every((move) => /^[RULB]'?$/.test(move))).toBe(true);
			expect(applySkewbScramble(scramble)).toEqual(state);
			expect(solveSkewbIn(state, 6, random)).toBeNull();
		}
	});

	it('Square-1', () => {
		for (const random of seeds(40, 'sq1')) {
			const {scramble, state} = generateSquare1(random);
			const turns = scramble.match(/\([^)]*\)|\//g) ?? [];

			expect(turns.join(' ')).toBe(scramble);
			expect(turns.length).toBeGreaterThanOrEqual(11);
			expect(applySquare1Scramble(scramble).equals(state)).toBe(true);
			expect(state.isSolved()).toBe(false);
		}
	});
});

describe('random-move scrambles', () => {
	it.each([
		[5, 5, 60],
		[6, 6, 80],
		[7, 7, 100],
	])(
		'%ix%i has %i moves and no move that undoes or merges with an earlier one',
		(size, _, count) => {
			const names =
				size === 5 ? '[RUFLDB]w?' : size === 6 ? '(3[RUF]w|[RUFLDB]w?)' : '3?[RUFLDB]w?';
			const pattern = new RegExp(`^${names}[2']?$`);

			for (const random of seeds(20, `big:${size}`)) {
				const turns = moves(generateBigCube(size, random).scramble);
				const layers = turns.map((move) => move.replace(/[2']$/, ''));

				expect(turns).toHaveLength(count);
				expect(turns.every((move) => pattern.test(move))).toBe(true);
				for (let i = 1; i < layers.length; i++) {
					const axis = (layer: string) =>
						'RUFLDB'.indexOf(layer.replace(/[3w]/g, '')) % 3;
					for (let j = i - 1; j >= 0 && axis(layers[j]) === axis(layers[i]); j--) {
						expect(layers[j]).not.toBe(layers[i]);
					}
				}
			}
		},
	);

	it('Megaminx has 7 lines of 10 turns, each ending with U', () => {
		const line = "(R(\\+\\+|--) D(\\+\\+|--) ){4}R(\\+\\+|--) D(\\+\\+ U|-- U')";
		const pattern = new RegExp(`^${line}( ${line}){6}$`);

		for (const random of seeds(20, 'minx')) {
			const {scramble} = generateMegaminx(random);

			expect(moves(scramble)).toHaveLength(77);
			expect(scramble).toMatch(pattern);
		}
	});

	it('Clock turns all 14 dials and uses no pins', () => {
		const turn = '([0-5][+-]|6\\+)';
		const front = ['UR', 'DR', 'DL', 'UL', 'U', 'R', 'D', 'L', 'ALL'];
		const back = ['U', 'R', 'D', 'L', 'ALL'];
		const pattern = new RegExp(
			`^${[...front.map((dial) => dial + turn), 'y2', ...back.map((dial) => dial + turn)].join(' ')}$`,
		);

		for (const random of seeds(20, 'clock')) {
			expect(generateClock(random).scramble).toMatch(pattern);
		}
	});
});
