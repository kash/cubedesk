import TimerPill from '@/components/timer/TimerPill';
import {Spinner} from '@/components/ui/spinner';
import {SolveSyncState, useSolveSyncState} from '@/db/persist/sync-status';
import React, {createContext, ReactNode, useCallback, useContext, useEffect, useState} from 'react';

const InlineNoticeContext = createContext<((delta: number) => void) | null>(null);

function syncMessage(syncState: SolveSyncState) {
	return syncState === 'downloading' ? 'Downloading your solves' : 'Syncing your solves';
}

interface ProviderProps {
	showPill: boolean;
	children: ReactNode;
}

export function SolveSyncProvider({showPill, children}: ProviderProps) {
	const [inlineNotices, setInlineNotices] = useState(0);
	const register = useCallback((delta: number) => setInlineNotices((count) => count + delta), []);

	return (
		<InlineNoticeContext.Provider value={register}>
			{children}
			{showPill && !inlineNotices ? <SolveSyncPill /> : null}
		</InlineNoticeContext.Provider>
	);
}

function SolveSyncPill() {
	const syncState = useSolveSyncState();

	if (syncState === 'idle') {
		return null;
	}

	return (
		<div
			role="status"
			aria-live="polite"
			className="bg-module text-text border-tmo-module/10 animate-in fade-in fill-mode-backwards pointer-events-none fixed right-4 bottom-[calc(1rem_+_env(safe-area-inset-bottom))] z-50 flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm shadow-lg delay-500 duration-200"
		>
			<Spinner className="size-4" aria-hidden />
			{syncMessage(syncState)}
		</div>
	);
}

export function SolveSyncNotice() {
	const syncState = useSolveSyncState();
	const register = useContext(InlineNoticeContext);

	useEffect(() => {
		if (!register) {
			return;
		}

		register(1);
		return () => register(-1);
	}, [register]);

	if (syncState === 'idle') {
		return null;
	}

	return (
		<TimerPill
			role="status"
			aria-live="polite"
			className="animate-in fade-in fill-mode-backwards mx-auto delay-500 duration-200"
		>
			<Spinner className="size-4 shrink-0" aria-hidden />
			{syncMessage(syncState)}
		</TimerPill>
	);
}
