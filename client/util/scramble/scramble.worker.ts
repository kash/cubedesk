import {generateScramble, ScrambleSeed} from '@/util/scramble/generate';

export interface ScrambleWorkerRequest {
	id: number;
	scrambleTypeId: string;
	seed?: ScrambleSeed;
}

export interface ScrambleWorkerResponse {
	id: number;
	scramble: string | null;
}

self.onmessage = (event: MessageEvent<ScrambleWorkerRequest>) => {
	const {id, scrambleTypeId, seed} = event.data;

	let scramble: string | null = null;
	try {
		scramble = generateScramble(scrambleTypeId, seed);
	} catch {
		// The main thread falls back to generating it itself
	}

	const response: ScrambleWorkerResponse = {id, scramble};
	self.postMessage(response);
};
