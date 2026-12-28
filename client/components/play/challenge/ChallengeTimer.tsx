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
			<DialogContent fullSize noPadding aria-describedby={undefined}>
				<DialogTitle className="absolute top-5 left-5 z-20 text-sm">{title}</DialogTitle>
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
