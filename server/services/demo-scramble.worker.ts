import {generateCube333} from '@/util/scramble/puzzles/cube333';
import {prepareFastSearch} from '@/util/scramble/puzzles/cube333/search';
import {createRandom} from '@/util/scramble/random';
import {parentPort} from 'node:worker_threads';

const port = parentPort;
if (!port) throw new Error('Demo scrambles require a worker thread');

prepareFastSearch();
port.on('message', (count: number) => {
	for (let i = 0; i < count; i++) {
		port.postMessage(generateCube333(createRandom()).scramble);
	}
});
