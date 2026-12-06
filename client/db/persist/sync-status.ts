import {emitEvent, useEventListener} from '@/util/event_handler';
import {useEffect, useState} from 'react';

export type SolveSyncState = 'idle' | 'syncing' | 'downloading';

let state: SolveSyncState = 'idle';
let activeSyncs = 0;
let idleWaiters: Array<() => void> = [];

export function getSolveSyncState(): SolveSyncState {
	return state;
}

export function beginSolveSync(hasLocalData: boolean): () => void {
	activeSyncs++;
	if (!hasLocalData) {
		setState('downloading');
	} else if (state === 'idle') {
		setState('syncing');
	}

	let finished = false;
	return () => {
		if (finished) {
			return;
		}
		finished = true;
		activeSyncs--;

		if (!activeSyncs) {
			setState('idle');
			const waiters = idleWaiters;
			idleWaiters = [];
			waiters.forEach((resolve) => resolve());
		}
	};
}

export function waitForSolveSync(): Promise<void> {
	if (!activeSyncs) {
		return Promise.resolve();
	}

	return new Promise((resolve) => idleWaiters.push(resolve));
}

export function useSolveSyncState(): SolveSyncState {
	const [current, setCurrent] = useState(getSolveSyncState);
	useEventListener('solveSyncStateEvent', (next) => setCurrent(next));

	useEffect(() => {
		setCurrent(getSolveSyncState());
	}, []);

	return current;
}

function setState(next: SolveSyncState) {
	if (state === next) {
		return;
	}

	state = next;
	emitEvent('solveSyncStateEvent', next);
}
