import TimerPill from '@/components/timer/TimerPill';
import {Spinner} from '@/components/ui/spinner';
import {usePendingSolves, usePracticeSyncing} from '@/db/persist/practice';
import {useSolveSyncState} from '@/db/persist/sync-status';
import {useOnline} from '@/util/hooks/useOnline';
import {CloudArrowUp, WifiSlash} from 'phosphor-react';
import React, {createContext, ReactNode, useCallback, useContext, useEffect, useState} from 'react';

const InlineNoticeContext = createContext<((delta: number) => void) | null>(null);

function useSyncMessage(incognito = false) {
	const state = useSolveSyncState();
	const online = useOnline();
	const pending = usePendingSolves();
	const uploading = usePracticeSyncing();
	const count = `${pending} ${pending === 1 ? 'solve' : 'solves'}`;

	if (!online) {
		return (
			<>
				<WifiSlash className="size-4 shrink-0" aria-hidden />
				{incognito
					? 'Offline · Incognito solves are temporary'
					: pending
						? `Offline · ${count} waiting to sync`
						: 'Offline · Solves saved on this device'}
			</>
		);
	}
	if (pending && !uploading) {
		return (
			<>
				<CloudArrowUp className="size-4 shrink-0" aria-hidden />
				{count} waiting to sync
			</>
		);
	}
	if (state === 'idle' && !pending) return null;
	return (
		<>
			<Spinner className="size-4 shrink-0" aria-hidden />
			{pending
				? `Syncing ${count}`
				: state === 'downloading'
					? 'Downloading your solves'
					: 'Syncing your solves'}
		</>
	);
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
	const message = useSyncMessage();

	if (!message) {
		return null;
	}

	return (
		<div
			role="status"
			aria-live="polite"
			className="bg-module text-text border-tmo-module/10 animate-in fade-in fill-mode-backwards pointer-events-none fixed right-4 bottom-[calc(1rem_+_env(safe-area-inset-bottom))] z-50 flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm shadow-lg delay-500 duration-200"
		>
			{message}
		</div>
	);
}

export function SolveSyncNotice({incognito = false}: {incognito?: boolean}) {
	const message = useSyncMessage(incognito);
	const register = useContext(InlineNoticeContext);

	useEffect(() => {
		if (!register) {
			return;
		}

		register(1);
		return () => register(-1);
	}, [register]);

	if (!message) {
		return null;
	}

	return (
		<TimerPill
			role="status"
			aria-live="polite"
			className="animate-in fade-in fill-mode-backwards mx-auto mb-1.5 delay-500 duration-200"
		>
			{message}
		</TimerPill>
	);
}
