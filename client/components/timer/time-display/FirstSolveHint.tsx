import {useGeneral} from '@/util/hooks/useGeneral';
import React from 'react';

export default function FirstSolveHint() {
	const mobileMode = useGeneral('mobile_mode');

	return (
		<div className="flex w-full items-center justify-center gap-2 text-base font-normal text-gray-500">
			{mobileMode ? (
				<span>Touch and hold to start the timer</span>
			) : (
				<>
					<span>Hold</span>
					<kbd className="rounded-md border border-b-2 border-gray-500/50 px-2 py-0.5 font-mono text-sm">
						space
					</kbd>
					<span>to start the timer</span>
				</>
			)}
		</div>
	);
}
