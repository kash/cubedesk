import {generateScramble, ScrambleSeed} from '@/util/scramble/generate';
import {prepareTables} from './tableCache';

export interface ScrambleWorkerRequest {
	id: number;
	scrambleTypeId: string;
	seed?: ScrambleSeed;
}

export interface ScrambleWorkerResponse {
	id: number;
	scramble: string | null;
}

self.onmessage = async (event: MessageEvent<ScrambleWorkerRequest>) => {
	const {id, scrambleTypeId, seed} = event.data;

	let scramble: string | null = null;
	let persist: (() => void) | undefined;
	try {
		persist = await prepareTables(scrambleTypeId);
		scramble = generateScramble(scrambleTypeId, seed);
	} catch {
		// The main thread falls back to generating it itself
	}

	const response: ScrambleWorkerResponse = {id, scramble};
	self.postMessage(response);
	persist?.();
};
