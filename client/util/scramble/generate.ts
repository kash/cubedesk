import {generateBigCube} from '@/util/scramble/puzzles/bigcube';
import {generateClock} from '@/util/scramble/puzzles/clock';
import {generateCube222} from '@/util/scramble/puzzles/cube222';
import {generateCube333, generateCube333Blind} from '@/util/scramble/puzzles/cube333';
import {generateCube444} from '@/util/scramble/puzzles/cube444';
import {generateFto} from '@/util/scramble/puzzles/fto';
import {generateMegaminx} from '@/util/scramble/puzzles/megaminx';
import {generatePyraminx} from '@/util/scramble/puzzles/pyraminx';
import {generateSkewb} from '@/util/scramble/puzzles/skewb';
import {generateSquare1} from '@/util/scramble/puzzles/square1';
import {createRandom, Random} from '@/util/scramble/random';

export type ScrambleSeed = string | number;

const GENERATORS: Record<string, (random: Random) => {scramble: string}> = {
	'222': generateCube222,
	'333': generateCube333,
	'333bl': generateCube333Blind,
	'444': generateCube444,
	'555': (random) => generateBigCube(5, random),
	'666': (random) => generateBigCube(6, random),
	'777': (random) => generateBigCube(7, random),
	pyram: generatePyraminx,
	skewb: generateSkewb,
	sq1: generateSquare1,
	clock: generateClock,
	minx: generateMegaminx,
	fto: generateFto,
};

// Kept free of app state so it can also run inside the scramble worker
export function generateScramble(scrambleTypeId: string, seed?: ScrambleSeed): string {
	const generator = Object.hasOwn(GENERATORS, scrambleTypeId) ? GENERATORS[scrambleTypeId] : null;
	if (!generator) {
		return '';
	}

	return generator(createRandom(seed)).scramble;
}
