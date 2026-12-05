import {solveCube333Facelets} from '@/util/scramble/puzzles/cube333';
import {Random} from '@/util/scramble/random';
import {generateCube444 as generateThreePhase} from '@/util/vendor/threephase';

export function generateCube444(random: Random): {scramble: string; facelets: string} {
	const {scramble, facelets} = generateThreePhase(random, solveCube333Facelets);
	return {scramble: String(scramble), facelets};
}
