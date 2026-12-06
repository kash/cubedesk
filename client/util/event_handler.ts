import type {SolveSyncState} from '@/db/persist/sync-status';
import {SettingValue} from '@/db/settings/init';
import {TrainerAlgorithmExtended} from '@/db/trainer/init';
import {Session} from '@/types/session';
import {Solve} from '@/types/solve';
import {useEffect, useRef} from 'react';

type Listener = (data: unknown) => void;

const listeners = new Map<keyof ClientEvent, Listener[]>();

export interface ClientEvent {
	startTimerEvent: {
		timeStartedAt: Date;
	};
	solveSavedEvent: Solve;
	sessionsDbUpdatedEvent: Session;
	solveDbUpdatedEvent: Solve;
	settingsDbUpdatedEvent: SettingValue;
	trainerDbUpdatedEvent: Partial<TrainerAlgorithmExtended> | null;
	trainerDbDeletedEvent: Partial<TrainerAlgorithmExtended> | null;
	singlePbEvent: string; // Event type
	avgPbEvent: string; // Event type
	singleAndAvgPbEvent: string; // Event type
	solveSyncStateEvent: SolveSyncState;
}

export function addEventListener<T extends keyof ClientEvent>(
	name: T,
	func: (data: ClientEvent[T]) => void,
	removeOtherListeners?: boolean
) {
	const current = removeOtherListeners ? [] : (listeners.get(name) ?? []);
	listeners.set(name, [...current, func as Listener]);
}

function removeEventListener(name: keyof ClientEvent, func: Listener) {
	const current = listeners.get(name);
	const index = current ? current.lastIndexOf(func) : -1;
	if (current && index !== -1) {
		listeners.set(
			name,
			current.filter((_, i) => i !== index),
		);
	}
}

export function emitEvent<T extends keyof ClientEvent>(name: T, payload?: ClientEvent[T]) {
	for (const listener of listeners.get(name) ?? []) {
		listener(payload);
	}
}

export function useEventListener<T extends keyof ClientEvent>(
	eventName: T,
	handler: (data: ClientEvent[T]) => void,
	deps: any[] = []
) {
	const savedHandler = useRef<((data: ClientEvent[T]) => void) | undefined>(undefined);

	useEffect(() => {
		savedHandler.current = handler;
	}, [handler]);

	useEffect(() => {
		const eventListener = (event) => savedHandler.current?.(event);

		addEventListener(eventName, eventListener);

		return () => {
			removeEventListener(eventName, eventListener);
		};
	}, [eventName, ...deps]);
}
