import DeleteSolveDialog, {useSolveDeletion} from '@/components/solve-info/DeleteSolveDialog';
import {TimerSwipe} from '@/components/timer/@types/interfaces';
import {displayTimerAlert} from '@/components/timer/helpers/notification';
import {resetScramble, restorePreviousScramble} from '@/components/timer/helpers/scramble';
import StreamOverlay from '@/components/timer/StreamOverlay';
import Timer, {ITimerContext} from '@/components/timer/Timer';
import {fetchLastSolve} from '@/db/solves/query';
import {updateSolveDb} from '@/db/solves/update';
import {useMe} from '@/util/hooks/useMe';
import {useSettings} from '@/util/hooks/useSettings';
import {getTimeString} from '@/util/time';
import {
	ArrowLeft,
	ArrowUp,
	ArrowUpLeft,
	ArrowUpRight,
	Icon,
	Info,
	Lock,
	Trash,
} from 'phosphor-react';
import React, {useMemo} from 'react';

function swipeFeedback(text: string, icon: Icon) {
	displayTimerAlert({text, icon, duration: 1800});
}

export default function DefaultTimer() {
	const me = useMe();
	const eventType = useSettings('event_type');
	const sessionId = useSettings('session_id');
	const deletion = useSolveDeletion(() => swipeFeedback('Solve deleted', Trash));

	const loggedIn = !!me;
	const timerSolveData = useMemo(
		() => ({
			session_id: loggedIn ? sessionId : 'demo',
			from_timer: true,
			event_type: eventType,
		}),
		[loggedIn, sessionId, eventType],
	);

	function handleSwipe(action: TimerSwipe, context: ITimerContext) {
		if (action === 'previous' || action === 'next') {
			if (context.scrambleLocked) return swipeFeedback('Scramble locked', Lock);
			if (action === 'next') {
				resetScramble(context, 'skip');
			} else if (!restorePreviousScramble(context)) {
				swipeFeedback('No previous scramble', ArrowLeft);
			}
			return;
		}

		const solve = fetchLastSolve(timerSolveData);
		if (!solve) return swipeFeedback('No solves yet', Info);
		if (action === 'delete') {
			deletion.requestDelete(solve);
			return;
		}

		const penalty = {dnf: action === 'dnf', plus_two: action === 'plusTwo'};
		if (solve.dnf !== penalty.dnf || solve.plus_two !== penalty.plus_two) {
			void updateSolveDb({...solve, ...penalty}, penalty);
		}

		if (action === 'dnf') {
			swipeFeedback(`DNF · ${getTimeString(solve.raw_time)}`, ArrowUpLeft);
		} else if (action === 'plusTwo') {
			swipeFeedback(`+2 · ${getTimeString((solve.raw_time ?? 0) + 2)}`, ArrowUp);
		} else {
			swipeFeedback(`Penalty cleared · ${getTimeString(solve.raw_time)}`, ArrowUpRight);
		}
	}

	return (
		<>
			{loggedIn && <StreamOverlay />}
			<Timer
				demoMode={!loggedIn}
				discordPrompt={loggedIn}
				solvesFilter={timerSolveData}
				onSwipe={handleSwipe}
			/>
			<DeleteSolveDialog {...deletion.dialogProps} />
		</>
	);
}
