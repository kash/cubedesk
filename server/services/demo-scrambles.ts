import {logger} from '@/server/services/logger';
import {join} from 'node:path';
import {MessageChannel, Worker} from 'node:worker_threads';

const BUFFER_SIZE = 8;
const MAX_WAITING = 32;
const RETRY_DELAY_MS = 10000;
const WAIT_TIMEOUT_MS = 1500;
const ready: string[] = [];
const waiting = new Set<(scramble: string) => void>();
let worker: Worker | undefined;
let retryAfter = 0;

export function startDemoScrambles() {
	if (worker || Date.now() < retryAfter) return;
	try {
		const source = __filename.endsWith('.ts');
		const thread = source
			? new Worker(join(__dirname, 'demo-scramble.worker.ts'), {
					execArgv: [
						'--no-experimental-strip-types',
						'-r',
						'ts-node/register/transpile-only',
					],
				})
			: new Worker(join(__dirname, 'demo-scramble.cjs'));
		thread.on('message', (scramble: string) => {
			const next = waiting.values().next().value;
			if (next) {
				next(scramble);
				thread.postMessage(1);
			} else {
				ready.push(scramble);
			}
		});
		thread.on('error', (error) => logger.warn('Demo scramble worker failed', {error}));
		thread.on('exit', () => {
			worker = undefined;
			retryAfter = Date.now() + RETRY_DELAY_MS;
			for (const resolve of waiting) resolve('');
		});
		thread.unref();
		thread.postMessage(BUFFER_SIZE - ready.length);
		worker = thread;
	} catch (error) {
		retryAfter = Date.now() + RETRY_DELAY_MS;
		logger.warn('Could not start the demo scramble worker', {error});
	}
}

export async function getDemoScramble(): Promise<string> {
	startDemoScrambles();
	const scramble = ready.shift();
	if (scramble) {
		worker?.postMessage(1);
		return scramble;
	}
	if (!worker || waiting.size >= MAX_WAITING) return '';
	return new Promise((resolve) => {
		const timeout = setTimeout(() => deliver(''), WAIT_TIMEOUT_MS);
		function deliver(result: string) {
			clearTimeout(timeout);
			waiting.delete(deliver);
			resolve(result);
		}
		waiting.add(deliver);
	});
}

let pendingChallenges = 0;

export async function getChallengeScramble(scrambleType: string): Promise<string> {
	startDemoScrambles();
	const thread = worker;
	if (!thread || pendingChallenges >= MAX_WAITING) return '';

	pendingChallenges++;
	const {port1, port2} = new MessageChannel();
	try {
		return await new Promise<string>((resolve) => {
			const timeout = setTimeout(() => resolve(''), 10000);
			port1.once('message', (scramble: string) => {
				clearTimeout(timeout);
				resolve(scramble);
			});
			thread.postMessage({scrambleType, reply: port2}, [port2]);
		});
	} finally {
		port1.close();
		pendingChallenges--;
	}
}
