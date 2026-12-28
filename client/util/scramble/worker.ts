import type {ScrambleSeed} from '@/util/scramble/generate';
import type {ScrambleWorkerRequest, ScrambleWorkerResponse} from '@/util/scramble/scramble.worker';

// The solvers build their lookup tables on the first scramble of each type, which would block the main thread for
// seconds on phones. The worker builds them instead, and keeps them for every later scramble.
interface Job {
	request: ScrambleWorkerRequest;
	resolve: (scramble: string | null) => void;
}

let worker: Worker | null | undefined;
let nextId = 1;
let running = false;
let retried = false;
const requests: Job[] = [];
const refills: Job[] = [];

async function startWorker(): Promise<Worker | null> {
	if (typeof window === 'undefined' || typeof Worker === 'undefined') {
		return null;
	}

	// Imported lazily because the dev server runs this file in Node, which can't resolve Vite's ?worker&url
	const {default: workerUrl} = await import('./scramble.worker?worker&url');
	const url = new URL(workerUrl, window.location.href);

	if (url.origin === window.location.origin) {
		return new Worker(url, {
			// The dev server serves the worker as an ES module, the build bundles it into a classic script
			type: process.env.ENV === 'development' ? 'module' : 'classic',
		});
	}
	// The build is served from the CDN, and browsers only start workers from the page's own origin
	const loader = new Blob([`importScripts(${JSON.stringify(url.href)});`], {
		type: 'text/javascript',
	});
	const loaderUrl = URL.createObjectURL(loader);
	try {
		return new Worker(loaderUrl);
	} finally {
		URL.revokeObjectURL(loaderUrl);
	}
}

async function run(request: ScrambleWorkerRequest): Promise<string | null> {
	if (worker === undefined) worker = await startWorker();
	const current = worker;
	if (!current) return null;
	return new Promise((resolve, reject) => {
		current.onmessage = (event: MessageEvent<ScrambleWorkerResponse>) => {
			if (event.data.id === request.id) resolve(event.data.scramble);
		};
		current.onerror = reject;
		current.onmessageerror = reject;
		current.postMessage(request);
	});
}

async function drain() {
	if (running) return;
	running = true;
	let job: Job | undefined;
	while ((job = requests.shift() ?? refills.shift())) {
		try {
			job.resolve(await run(job.request));
		} catch {
			worker?.terminate();
			if (retried) {
				worker = null;
				job.resolve(null);
			} else {
				retried = true;
				worker = undefined;
				requests.unshift(job);
			}
		}
	}
	running = false;
}

/**
 * Generates a scramble off the main thread. Resolves to null when workers aren't available, so the caller can
 * generate it itself.
 */
export function generateScrambleInWorker(
	scrambleTypeId: string,
	seed?: ScrambleSeed,
	ahead = false,
): Promise<string | null> {
	return new Promise((resolve) => {
		const request = {id: nextId++, scrambleTypeId, seed};
		const queue = ahead ? refills : requests;
		queue.push({request, resolve});
		void drain();
	});
}
