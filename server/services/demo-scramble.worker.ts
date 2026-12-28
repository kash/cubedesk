import {generateScramble} from '@/util/scramble/generate';
import {generateCube333} from '@/util/scramble/puzzles/cube333';
import {prepareFastSearch} from '@/util/scramble/puzzles/cube333/search';
import {createRandom} from '@/util/scramble/random';
import {MessagePort, parentPort} from 'node:worker_threads';

const port = parentPort;
if (!port) throw new Error('Demo scrambles require a worker thread');

prepareFastSearch();
port.on('message', (request: number | {scrambleType: string; reply: MessagePort}) => {
	if (typeof request !== 'number') {
		request.reply.postMessage(generateScramble(request.scrambleType));
		request.reply.close();
		return;
	}
	const count = request;
	for (let i = 0; i < count; i++) {
		port.postMessage(generateCube333(createRandom()).scramble);
	}
});
