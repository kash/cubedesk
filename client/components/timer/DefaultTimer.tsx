import DeleteSolveDialog, {useSolveDeletion} from '@/components/solve-info/DeleteSolveDialog';
import {DeviceSetup, TimerSwipe} from '@/components/timer/@types/interfaces';
import {displayTimerAlert} from '@/components/timer/helpers/notification';
import {resetScramble, restorePreviousScramble} from '@/components/timer/helpers/scramble';
import {useIncognito} from '@/components/timer/Incognito';
import StreamOverlay from '@/components/timer/StreamOverlay';
import Timer, {ITimerContext} from '@/components/timer/Timer';
import {useTimerPictureInPicture} from '@/components/timer/TimerPictureInPicture';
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
import React, {lazy, Suspense, useMemo, useState} from 'react';
import {useLocation} from 'react-router-dom';

const Welcome = lazy(() => import('@/components/welcome/Welcome'));

function swipeFeedback(text: string, icon: Icon) {
	displayTimerAlert({text, icon, duration: 1800});
}

export default function DefaultTimer() {
	const me = useMe();
	const pictureInPicture = useTimerPictureInPicture();
	const savedEventType = useSettings('event_type');
	const {incognito, toggleIncognito} = useIncognito(savedEventType);
	const eventType = incognito?.eventType ?? savedEventType;
	const sessionId = useSettings('session_id');
	const deletion = useSolveDeletion(
		() => swipeFeedback('Solve deleted', Trash),
		incognito?.deleteSolve,
	);

	const loggedIn = !!me;
	const location = useLocation();
	const welcome = loggedIn && new URLSearchParams(location.search).has('welcome');
	const [deviceSetup, setDeviceSetup] = useState<DeviceSetup | null>(null);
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

		const solve = incognito ? incognito.solves[0] : fetchLastSolve(timerSolveData);
		if (!solve) return swipeFeedback('No solves yet', Info);
		if (action === 'delete') {
			deletion.requestDelete(solve);
			return;
		}

		const penalty = {dnf: action === 'dnf', plus_two: action === 'plusTwo'};
		if (solve.dnf !== penalty.dnf || solve.plus_two !== penalty.plus_two) {
			if (incognito) incognito.setPenalty(solve, penalty);
			else void updateSolveDb({...solve, ...penalty}, penalty);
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
			{loggedIn && !incognito && <StreamOverlay solvesFilter={timerSolveData} />}
			<Timer
				demoMode={!loggedIn}
				pictureInPicture={pictureInPicture}
				discordPrompt={loggedIn && !incognito && !welcome}
				disabled={welcome}
				deviceSetup={deviceSetup}
				eventType={eventType}
				onToggleIncognito={toggleIncognito}
				incognito={incognito}
				ignorePbEvents={!!incognito}
				mobileFooter={incognito?.mobileFooter}
				solvesFilter={incognito ? {event_type: eventType} : timerSolveData}
				onSwipe={handleSwipe}
			/>
			<DeleteSolveDialog {...deletion.dialogProps} />
			{welcome && (
				<Suspense fallback={<div className="fixed inset-0 z-[1000000] bg-black/80" />}>
					<Welcome setDeviceSetup={setDeviceSetup} />
				</Suspense>
			)}
		</>
	);
}
