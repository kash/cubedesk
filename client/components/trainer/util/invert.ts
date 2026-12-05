import {invertAlg, tokens} from '@/components/trainer/util/nxn';

const MOVE = /^\d*[URFDLBurfdlbxyzMES]w?\d*'?$/;

export function invertAlgorithm(algorithm: string): string | null {
	const moves = tokens(algorithm);
	if (!moves.length || !moves.every((move) => MOVE.test(move))) return null;
	return invertAlg(algorithm);
}
