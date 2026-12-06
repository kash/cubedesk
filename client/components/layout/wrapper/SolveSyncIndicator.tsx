import {Spinner} from '@/components/ui/spinner';
import {useSolveSyncState} from '@/db/persist/sync-status';
import React from 'react';

export default function SolveSyncIndicator() {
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
			{syncState === 'downloading' ? 'Downloading your solves' : 'Syncing your solves'}
		</div>
	);
}
