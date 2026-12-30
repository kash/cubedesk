import HeaderControl from '@/components/timer/header-control/HeaderControl';
import TimerScramble from '@/components/timer/time-display/timer-scramble/TimerScramble';
import {DialogTitle} from '@/components/ui/dialog';
import {cn} from '@/util/cn';
import React, {ReactNode} from 'react';
import './single-player.css';

export function SinglePlayerTitle({children}: {children: ReactNode}) {
	return <DialogTitle className="single-player-title">{children}</DialogTitle>;
}

export function SinglePlayerRound({
	children,
	className,
	setup = false,
	hideScramble = false,
}: {
	children: ReactNode;
	className?: string;
	setup?: boolean;
	hideScramble?: boolean;
}) {
	return (
		<>
			{!setup && (
				<div className="short:min-h-14 relative min-h-[4.75rem] shrink-0">
					<HeaderControl />
				</div>
			)}
			<div
				data-timer-main
				className={cn('select-none', {'single-player-round': !setup}, className)}
			>
				{!setup && !hideScramble && (
					<div className="single-player-scramble">
						<TimerScramble />
					</div>
				)}
				{children}
			</div>
		</>
	);
}
