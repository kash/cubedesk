import GameExitButton from '@/components/play/game/GameExitButton';
import FirstSolveHint from '@/components/timer/time-display/FirstSolveHint';
import Timer from '@/components/timer/Timer';
import {Dialog, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {useSettings} from '@/util/hooks/useSettings';
import React from 'react';

interface Props {
	title: string;
	event: string;
	scramble: string;
	onClose: () => void;
	onSolve: (time: number) => void;
}

export default function ChallengeTimer({title, event, scramble, onClose, onSolve}: Props) {
	const manual = useSettings('manual_entry');
	const keyboard = useSettings('timer_type') === 'keyboard';
	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent fullSize noPadding hideCloseButton aria-describedby={undefined}>
				<div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 p-5">
					<DialogTitle className="m-0 text-sm">{title}</DialogTitle>
					<GameExitButton />
				</div>
				<Timer
					inDialog
					focusMode
					ignorePbEvents
					timerLayout="bottom"
					headerOptions={{hide: true}}
					eventType={event}
					scrambleLocked
					hideScrambleActions
					scramble={scramble}
					solvesFilter={{}}
					subTimerActions={keyboard && !manual ? <FirstSolveHint /> : null}
					onSolve={(solve) => onSolve(solve.dnf ? -1 : Math.round(solve.time * 1000))}
				/>
			</DialogContent>
		</Dialog>
	);
}
