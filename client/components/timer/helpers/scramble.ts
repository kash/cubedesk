import type {ScrambleSeed} from '@/util/scramble/generate';
import {setTimerParam} from '@/components/timer/helpers/params';
import {ITimerContext} from '@/components/timer/Timer';
import {SCRAMBLE_VERSION} from '@/shared/match/consts';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {generateScrambleInWorker} from '@/util/scramble/worker';

// One scramble per scramble type, generated ahead of time in a worker. The solvers build lookup tables on the first
// scramble of each type, which takes seconds for 4x4 on phones, so scrambles are taken from here instead of being
// generated during a tap.
const NEXT_SCRAMBLES_KEY = `cubedesk.nextScrambles.v${SCRAMBLE_VERSION}`;
const MAX_MATCH_SCRAMBLES = 6;

const matchScrambles = new Map<string, Promise<string>>();

export async function getNewScramble(scrambleTypeId: string): Promise<string> {
	const stored = takeStoredScramble(scrambleTypeId);
	const scramble = stored ?? (await generateScrambleOffMainThread(scrambleTypeId));
	scheduleNextScramble(scrambleTypeId);
	return scramble;
}

export function getMatchScramble(
	scrambleTypeId: string,
	matchId: string,
	solveIndex: number,
): Promise<string> {
	const scramble = getSeededScramble(scrambleTypeId, getMatchSeed(matchId, solveIndex), false);
	void getSeededScramble(scrambleTypeId, getMatchSeed(matchId, solveIndex + 1), true);
	return scramble;
}

function getMatchSeed(matchId: string, solveIndex: number): string {
	return `${matchId}:${solveIndex}`;
}

function getSeededScramble(
	scrambleTypeId: string,
	seed: ScrambleSeed,
	ahead: boolean,
): Promise<string> {
	const key = `${scrambleTypeId}:${seed}`;
	const cached = matchScrambles.get(key);
	if (cached) {
		return cached;
	}

	const scramble = generateScrambleInWorker(scrambleTypeId, seed).then((result) => {
		if (result !== null) {
			return result;
		}

		return ahead
			? new Promise<string>((resolve) => {
					whenIdle(() => resolve(generateOnMainThread(scrambleTypeId, seed)));
				})
			: generateOnMainThread(scrambleTypeId, seed);
	});

	matchScrambles.set(key, scramble);
	scramble.catch(() => matchScrambles.delete(key));
	for (const oldest of matchScrambles.keys()) {
		if (matchScrambles.size <= MAX_MATCH_SCRAMBLES) {
			break;
		}
		matchScrambles.delete(oldest);
	}

	return scramble;
}

async function generateOnMainThread(scrambleTypeId: string, seed?: ScrambleSeed): Promise<string> {
	const {generateScramble} = await import('@/util/scramble/generate');
	return generateScramble(scrambleTypeId, seed);
}

async function generateScrambleOffMainThread(scrambleTypeId: string) {
	const scramble = await generateScrambleInWorker(scrambleTypeId);
	return scramble ?? generateOnMainThread(scrambleTypeId);
}

function whenIdle(task: () => void) {
	if (typeof window.requestIdleCallback === 'function') {
		window.requestIdleCallback(task, {timeout: 5000});
	} else {
		setTimeout(task, 500);
	}
}

function readStoredScrambles(): Record<string, string> {
	try {
		const stored = JSON.parse(localStorage.getItem(NEXT_SCRAMBLES_KEY) ?? '{}');
		return stored && typeof stored === 'object' ? stored : {};
	} catch {
		return {};
	}
}

function writeStoredScrambles(scrambles: Record<string, string>) {
	try {
		localStorage.setItem(NEXT_SCRAMBLES_KEY, JSON.stringify(scrambles));
	} catch {
		// Storage unavailable: scrambles are generated on demand instead
	}
}

function takeStoredScramble(scrambleTypeId: string): string | null {
	if (typeof window === 'undefined') {
		return null;
	}

	const scrambles = readStoredScrambles();
	const scramble = scrambles[scrambleTypeId];
	if (typeof scramble !== 'string' || !scramble) {
		return null;
	}

	// Each stored scramble is used once
	delete scrambles[scrambleTypeId];
	writeStoredScrambles(scrambles);
	return scramble;
}

/**
 * Makes sure a scramble for this type is stored, so the next getNewScramble doesn't have to generate one. Call it when
 * a timer shows a scramble that didn't come from getNewScramble, like the one rendered by the server.
 */
export function prepareScramble(scrambleTypeId: string) {
	if (typeof window === 'undefined' || readStoredScrambles()[scrambleTypeId]) {
		return;
	}

	scheduleNextScramble(scrambleTypeId);
}

function storeScramble(scrambleTypeId: string, scramble: string) {
	if (scramble) {
		writeStoredScrambles({...readStoredScrambles(), [scrambleTypeId]: scramble});
	}
}

function scheduleNextScramble(scrambleTypeId: string) {
	if (typeof window === 'undefined') {
		return;
	}

	void generateScrambleInWorker(scrambleTypeId).then((scramble) => {
		if (scramble !== null) {
			storeScramble(scrambleTypeId, scramble);
			return;
		}

		// No worker, so build it on the main thread while the browser is idle
		whenIdle(() => {
			void generateOnMainThread(scrambleTypeId).then((generated) =>
				storeScramble(scrambleTypeId, generated),
			);
		});
	});
}

let scrambleRequestId = 0;

export function resetScramble(context: ITimerContext) {
	const {eventType, scrambleLocked, customScrambleFunc} = context;
	const ct = getEventTypeInfoById(eventType ?? '');
	const requestId = ++scrambleRequestId;

	if (customScrambleFunc) {
		setTimerParam('scramble', customScrambleFunc(context));
		return;
	}

	if (scrambleLocked) {
		return;
	}

	const scrambleTypeId = ct?.scramble ?? eventType ?? '333';
	const stored = takeStoredScramble(scrambleTypeId);
	if (stored) {
		setTimerParam('scramble', stored);
		scheduleNextScramble(scrambleTypeId);
		return;
	}

	void getNewScramble(scrambleTypeId).then((scramble) => {
		if (requestId === scrambleRequestId) {
			setTimerParam('scramble', scramble);
		}
	});
}
