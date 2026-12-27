import samples from '@/util/scramble/fixtures/scrambles-v3.json';
import {generateScramble} from '@/util/scramble/generate';
import {generateBigCube} from '@/util/scramble/puzzles/bigcube';
import {generateClock} from '@/util/scramble/puzzles/clock';
import {generateCube222} from '@/util/scramble/puzzles/cube222';
import {
	generateCube333,
	generateCube333Blind,
	solveCube333Facelets,
} from '@/util/scramble/puzzles/cube333';
import {generateCube444} from '@/util/scramble/puzzles/cube444';
import {generateMegaminx} from '@/util/scramble/puzzles/megaminx';
import {generatePyraminx} from '@/util/scramble/puzzles/pyraminx';
import {generateSkewb} from '@/util/scramble/puzzles/skewb';
import {generateSquare1} from '@/util/scramble/puzzles/square1';
import {createSeededRandom, Random} from '@/util/scramble/random';
import {cubeFacelets, layoutCube} from '@/util/scramble/visual/cube';
import {pyraminxFacelets} from '@/util/scramble/visual/pyraminx';
import {skewbFacelets} from '@/util/scramble/visual/skewb';
import {layoutSquare1} from '@/util/scramble/visual/square1';
import Cube from 'cubejs';

const SOLVED_333 = new Cube().asString();

function shortPositions(
	faces: string,
	suffixes: string[],
	depth: number,
	replay: (scramble: string) => string | null,
) {
	const positions = new Set<string>();
	function visit(sequence: string, previous: string, remaining: number) {
		const state = replay(sequence);
		if (!state) throw new Error(`Invalid test moves ${sequence}`);
		positions.add(state);
		if (!remaining) return;
		for (const face of faces) {
			if (face === previous) continue;
			for (const suffix of suffixes) {
				visit(sequence + ' ' + face + suffix, face, remaining - 1);
			}
		}
	}
	visit('', '', depth);
	return positions;
}

function replaySquare1(scramble: string) {
	let top = [0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7];
	let bottom = [8, 9, 9, 10, 11, 11, 12, 13, 13, 14, 15, 15];
	let flipped = false;
	const shift = (ring: number[], amount: number) =>
		ring.map((_, i) => ring[(i + 12 - amount) % 12]);
	for (const token of scramble.match(/\([^)]*\)|\//g) ?? []) {
		if (token === '/') {
			for (let i = 0; i < 6; i++) {
				[top[i], bottom[i]] = [bottom[i], top[i]];
			}
			flipped = !flipped;
		} else {
			const [a, b] = token.slice(1, -1).split(',').map(Number);
			top = shift(top, a);
			bottom = shift(bottom, b);
		}
	}
	return {top, bottom, flipped};
}

function seeds(count: number, label: string) {
	return Array.from({length: count}, (_, i) => createSeededRandom(`${label}:${i}`));
}

function moves(scramble: string): string[] {
	return scramble.split(' ').filter(Boolean);
}

describe('generateScramble', () => {
	it.each(Object.entries(samples))(
		'keeps seeded %s scrambles compatible with version 3',
		(event, fixtures) => {
			for (const [i, sample] of fixtures.entries()) {
				const scramble = generateScramble(event, `golden:${i}`);
				expect(scramble).toBe(sample.scramble);
				if (/^[2-7]/.test(event) && 'colors' in sample) {
					const cube = layoutCube(scramble, Number(event[0]));
					if (!cube) throw new Error(`Invalid ${event} preview`);
					const colors = [cube.U, cube.L, cube.F, cube.R, cube.B, cube.D].flat();
					expect(colors.join(' ')).toBe(sample.colors);
				}
			}
			expect(generateScramble(event, 'golden:0')).toBe(fixtures[0].scramble);
			expect(new Set(fixtures.map(({scramble}) => scramble)).size).toBe(fixtures.length);
		},
	);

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
		const tooClose = shortPositions('URF', ['', '2', "'"], 3, (s) => cubeFacelets(2, s));
		for (const random of seeds(15, '222')) {
			const {scramble, state} = generateCube222(random);

			expect(moves(scramble)).toHaveLength(11);
			expect(cubeFacelets(2, scramble)).toBe(state);
			expect(tooClose.has(state)).toBe(false);
		}
	});

	it('3x3', () => {
		expect(solveCube333Facelets(SOLVED_333)).toBe('');
		for (const sample of samples['333']) {
			const cube = new Cube().move(sample.scramble);
			const solution = solveCube333Facelets(cube.asString());
			expect(moves(solution).length).toBeLessThanOrEqual(21);
			expect(cube.move(solution).isSolved()).toBe(true);
		}

		const oneMoveAway = 'RUFLDB'
			.split('')
			.flatMap((face) => [face, `${face}2`, `${face}'`])
			.map((move) => cubeFacelets(3, move));

		for (const random of seeds(20, '333')) {
			const {scramble, facelets} = generateCube333(random);
			const cube = new Cube();
			cube.move(scramble);

			expect(moves(scramble).length).toBeLessThanOrEqual(21);
			expect(cubeFacelets(3, scramble)).toBe(facelets);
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
			expect(cubeFacelets(3, turns.join(' '))).toBe(facelets);

			if (orientation.length) {
				const lastAxis = 'RUFLDB'.indexOf(turns[turns.length - 1][0]) % 3;
				expect(lastAxis).not.toBe('RUF'.indexOf(orientation[0][0]));
			}

			const rotated = cubeFacelets(3, scramble);
			expect(rotated).toBe(
				new Cube()
					.move(scramble.replace(/([RUF])w/g, (_, face) => face.toLowerCase()))
					.asString(),
			);
			orientations.set(
				orientation.join(' '),
				[4, 13, 22, 31, 40, 49].map((i) => rotated![i]).join(''),
			);
		}

		expect(orientations.size).toBe(24);
		expect(new Set(orientations.values()).size).toBe(24);
	});

	it('4x4', () => {
		const rotations = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap((x) =>
			['', 'y', 'y2', "y'"].map((y) => x + ' ' + y),
		);
		expect(rotations).toHaveLength(24);

		for (const random of seeds(6, '444')) {
			const {scramble, facelets} = generateCube444(random);
			const reached = rotations.map((rotation) => cubeFacelets(4, `${scramble} ${rotation}`));

			expect(moves(scramble).every((move) => /^[RUFLDB]w?[2']?$/.test(move))).toBe(true);
			expect(facelets).toHaveLength(96);
			expect(reached).toContain(facelets);
		}
	});

	it('Pyraminx', () => {
		const tooClose = shortPositions('ULRB', ['', "'"], 5, pyraminxFacelets);
		for (const random of seeds(60, 'pyram')) {
			const {scramble, state} = generatePyraminx(random);
			const turns = moves(scramble);
			const tips = turns.filter((move) => /^[ulrb]'?$/.test(move));

			expect(turns.slice(0, 11).every((move) => /^[ULRB]'?$/.test(move))).toBe(true);
			expect(turns.slice(11)).toEqual(tips);
			expect(new Set(tips.map((move) => move[0])).size).toBe(tips.length);
			expect(pyraminxFacelets(scramble)).toBe(state);
			expect(tooClose.has(pyraminxFacelets(turns.slice(0, 11).join(' '))!)).toBe(false);
		}
	});

	it('Skewb', () => {
		const tooClose = shortPositions('ULRB', ['', "'"], 6, skewbFacelets);
		for (const random of seeds(60, 'skewb')) {
			const {scramble, state} = generateSkewb(random);

			expect(moves(scramble)).toHaveLength(11);
			expect(moves(scramble).every((move) => /^[RULB]'?$/.test(move))).toBe(true);
			expect(skewbFacelets(scramble)).toBe(state);
			expect(tooClose.has(state)).toBe(false);
		}
	});

	it('Square-1', () => {
		for (const random of seeds(40, 'sq1')) {
			const {scramble, state} = generateSquare1(random);
			const turns = scramble.match(/\(-?\d+,-?\d+\)|\//g) ?? [];

			expect(turns.join(' ')).toBe(scramble);
			expect(turns.length).toBeGreaterThanOrEqual(11);
			expect(layoutSquare1(scramble)).not.toBeNull();
			expect(replaySquare1(scramble)).toEqual(state);
			expect(state).not.toEqual(replaySquare1(''));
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
