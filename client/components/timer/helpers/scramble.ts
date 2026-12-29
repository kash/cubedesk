import type {ScrambleSeed} from '@/util/scramble/generate';
import {setTimerParam, setTimerParams} from '@/components/timer/helpers/params';
import {ITimerContext} from '@/components/timer/Timer';
import {getMatchSeed, SCRAMBLE_VERSION} from '@/shared/match/consts';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {generateScrambleInWorker} from '@/util/scramble/worker';
import {getTimerStore} from '@/util/store/getTimer';

// One scramble per scramble type, generated ahead of time in a worker. The solvers build lookup tables on the first
// scramble of each type, which takes seconds for 4x4 on phones, so scrambles are taken from here instead of being
// generated during a tap.
const NEXT_SCRAMBLES_KEY = `cubedesk.nextScrambles.v${SCRAMBLE_VERSION}`;
const MAX_MATCH_SCRAMBLES = 6;

const matchScrambles = new Map<string, Promise<string>>();
const refills = new Map<string, Promise<string>>();
let memoryScrambles: Record<string, string> | undefined;

function takeScramble(scrambleTypeId: string): string | Promise<string> {
	if (scrambleTypeId === 'none') return '';
	const stored = takeStoredScramble(scrambleTypeId);
	if (stored) return stored;

	const refill = refills.get(scrambleTypeId);
	refills.delete(scrambleTypeId);
	return refill ?? generate(scrambleTypeId);
}

export async function getNewScramble(scrambleTypeId: string) {
	const scramble = await takeScramble(scrambleTypeId);
	if (scramble) prepareScramble(scrambleTypeId);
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

	const scramble = generate(scrambleTypeId, seed, ahead);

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

async function generate(scrambleTypeId: string, seed?: ScrambleSeed, ahead = false) {
	const scramble = await generateScrambleInWorker(scrambleTypeId, seed, ahead);
	if (scramble !== null) return scramble;
	if (ahead) await new Promise<void>((resolve) => whenIdle(resolve));
	const {generateScramble} = await import('@/util/scramble/generate');
	return generateScramble(scrambleTypeId, seed);
}

function whenIdle(task: () => void) {
	if (typeof window.requestIdleCallback === 'function') {
		window.requestIdleCallback(task, {timeout: 5000});
	} else {
		setTimeout(task, 500);
	}
}

function readStoredScrambles(): Record<string, string> {
	if (memoryScrambles) return memoryScrambles;
	try {
		const stored = JSON.parse(localStorage.getItem(NEXT_SCRAMBLES_KEY) ?? '{}');
		return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
	} catch {
		memoryScrambles = {};
		return memoryScrambles;
	}
}

function writeStoredScrambles(scrambles: Record<string, string>) {
	if (memoryScrambles) {
		memoryScrambles = scrambles;
		return;
	}
	try {
		localStorage.setItem(NEXT_SCRAMBLES_KEY, JSON.stringify(scrambles));
	} catch {
		memoryScrambles = scrambles;
		try {
			localStorage.removeItem(NEXT_SCRAMBLES_KEY);
		} catch {
			return;
		}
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
	if (
		typeof window === 'undefined' ||
		scrambleTypeId === 'none' ||
		refills.has(scrambleTypeId) ||
		readStoredScrambles()[scrambleTypeId]
	) {
		return;
	}

	const refill = generate(scrambleTypeId, undefined, true);
	refills.set(scrambleTypeId, refill);
	void refill.then(
		(scramble) => {
			if (refills.get(scrambleTypeId) !== refill) return;
			refills.delete(scrambleTypeId);
			if (scramble) {
				writeStoredScrambles({...readStoredScrambles(), [scrambleTypeId]: scramble});
			}
		},
		() => {
			if (refills.get(scrambleTypeId) === refill) refills.delete(scrambleTypeId);
		},
	);
}

let pendingReset: {next: Promise<string>; skip: boolean} | undefined;

export function cancelScrambleReset() {
	pendingReset = undefined;
}

export function restorePreviousScramble(context: ITimerContext) {
	if (context.scrambleLocked || context.customScrambleFunc) return false;
	if (pendingReset?.skip) {
		cancelScrambleReset();
		return true;
	}
	if (!context.previousScramble) return false;
	setTimerParams({scramble: context.previousScramble, previousScramble: undefined});
	return true;
}

export function resetScramble(
	context: ITimerContext,
	reason: 'reset' | 'skip' | 'recover' = 'reset',
) {
	if (reason !== 'reset' && pendingReset) return;
	cancelScrambleReset();
	const {eventType, scrambleLocked, customScrambleFunc} = context;

	if (reason !== 'skip' && context.previousScramble) {
		setTimerParam('previousScramble', undefined);
	}

	if (customScrambleFunc) {
		setTimerParam('scramble', customScrambleFunc(context));
		return;
	}

	if (scrambleLocked) return;

	const ct = getEventTypeInfoById(eventType ?? '');
	const scrambleType = ct?.scramble ?? eventType ?? '333';
	const next = takeScramble(scrambleType);

	function display(scramble: string) {
		setTimerParams({
			scramble,
			previousScramble: reason === 'skip' ? context.scramble : undefined,
		});
		if (scramble) prepareScramble(scrambleType);
	}

	if (typeof next === 'string') {
		display(next);
		return;
	}

	pendingReset = {next, skip: reason === 'skip'};
	void next.then(
		(scramble) => {
			if (pendingReset?.next !== next) return;
			pendingReset = undefined;
			if (
				reason === 'skip' &&
				(getTimerStore('timeStartedAt') || getTimerStore('inInspection'))
			)
				return;
			if (
				!getTimerStore('scrambleLocked') &&
				getTimerStore('scramble') === context.scramble
			) {
				display(scramble);
			}
		},
		(error) => {
			if (pendingReset?.next === next) pendingReset = undefined;
			console.error('Could not generate scramble', error);
		},
	);
}
