import {
	smartCubeMismatched,
	smartCubeSelected,
	timesOnDevice,
} from '@/components/timer/helpers/util';
import FirstSolveHint from '@/components/timer/time-display/FirstSolveHint';
import Manual from '@/components/timer/time-display/Manual';
import StackMat from '@/components/timer/time-display/stackmat/StackMat';
import {stackMatConnected, useStackMat} from '@/components/timer/time-display/stackmat/useStackMat';
import StartInstructions from '@/components/timer/time-display/StartInstructions';
import {useTimerContext} from '@/components/timer/Timer';
import {MOBILE_FONT_SIZE_MULTIPLIER} from '@/db/settings/update';
import {fetchDemoSolveCount} from '@/db/solves/query';
import {getEventTypeName} from '@/util/cubes/util';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useSettings} from '@/util/hooks/useSettings';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {getTimeString} from '@/util/time';
import {clsx} from 'clsx';
import React, {ReactNode, useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';

export default function TimeDisplay() {
	const context = useTimerContext();
	const [time, setTime] = useState(0);
	const timerCounter = useRef<number | null>(null);
	const timerLocked = useRef<boolean>(false);

	const {
		disabled,
		hideTime,
		canStart,
		smartCanStart,
		smartCubeNeedsSolve,
		dnfTime,
		subTimerActions,
		solving,
		finalTime,
		timeStartedAt,
		spaceTimerStarted,
		inInspection,
		inspectionTimer,
	} = context;

	const inspectionOn = useSettings('inspection');
	const {manualEntry} = context;
	const hideTimeWhenSolving = useSettings('hide_time_when_solving');
	const wholeSecondsWhenSolving = useSettings('whole_seconds_when_solving');
	const timerFontFamily = useSettings('timer_font_family');
	const {timerType} = context;
	const stackMatOn = timerType === 'stackmat';
	const zeroOutTimeAfterSolve = useSettings('zero_out_time_after_solve');
	const stackMatStatus = useStackMat(stackMatOn && !manualEntry && !hideTime);
	const stackMatIdle = stackMatOn && !timeStartedAt;

	const solveDbVersion = useSolveDb();
	const [showFirstSolveHint, setShowFirstSolveHint] = useState(false);

	useEffect(() => {
		setShowFirstSolveHint(
			!!context.demoMode &&
				!context.incognito &&
				fetchDemoSolveCount(context.solvesFilter) === 0,
		);
	}, [context.demoMode, context.incognito, context.solvesFilter, solveDbVersion]);

	const mobileMode = useGeneral('mobile_mode');
	const shortLandscape = useGeneral('short_landscape');
	let timerTimeSize = useSettings('timer_time_size');
	if (mobileMode) {
		timerTimeSize *= MOBILE_FONT_SIZE_MULTIPLIER;
	}

	const stopInterval = useCallback(() => {
		timerLocked.current = true;

		if (finalTime === undefined || finalTime < 0) {
			setTime(0);
		} else {
			setTime(finalTime / 1000);
		}

		if (timerCounter.current) {
			cancelAnimationFrame(timerCounter.current);
		}
		timerCounter.current = null;
		timerLocked.current = false;

		if (zeroOutTimeAfterSolve) {
			setTime(0);
		}
	}, [finalTime, zeroOutTimeAfterSolve]);

	const startInterval = useCallback(() => {
		if (timerCounter.current) {
			return;
		}
		const tick = () => {
			timerCounter.current = requestAnimationFrame(tick);

			if (timerLocked.current || (!solving && !finalTime) || !timeStartedAt) {
				return;
			}

			const runningTime = Math.max(0, Date.now() - timeStartedAt.getTime()) / 1000;
			setTime(runningTime);
		};
		timerCounter.current = requestAnimationFrame(tick);
	}, [solving, finalTime, timeStartedAt]);

	useEffect(() => {
		if (!solving && finalTime) {
			stopInterval();
		} else if (!timerCounter.current && timeStartedAt) {
			startInterval();
		}
		if (!solving && finalTime !== undefined && finalTime < 0) {
			setTime(0);
		}
	}, [solving, finalTime, timeStartedAt, startInterval, stopInterval]);

	useEffect(() => {
		return () => {
			if (timerCounter.current) cancelAnimationFrame(timerCounter.current);
			timerCounter.current = null;
		};
	}, []);

	if (manualEntry && !timesOnDevice(timerType)) {
		return <Manual key={context.incognito ? 'incognito' : 'regular'} />;
	}

	let timeStr;
	let bottomInfo: ReactNode = null;
	if (inspectionOn) {
		bottomInfo = <StartInstructions>Inspection on</StartInstructions>;
	}

	if (inInspection) {
		if (inspectionTimer <= 2) {
			timeStr = '+2';
		} else {
			timeStr = String(inspectionTimer - 2);
		}
	} else if (stackMatIdle && !stackMatConnected(stackMatStatus)) {
		timeStr = '--:--';
	} else if (solving && wholeSecondsWhenSolving) {
		timeStr = getTimeString(Math.floor(time), 0);
	} else if (
		context.incognito &&
		timerType === 'keyboard' &&
		!solving &&
		!zeroOutTimeAfterSolve
	) {
		const last = context.incognito.solves[0];
		timeStr = getTimeString(last ?? 0) + (last?.plus_two && !last.dnf ? '+' : '');
	} else {
		timeStr = getTimeString(time);
	}

	if (dnfTime && inInspection) {
		timeStr = 'DNF';
	}

	if (hideTimeWhenSolving && timeStartedAt) {
		timeStr = 'solve';
	}

	if (showFirstSolveHint && timerType === 'keyboard') {
		bottomInfo = <FirstSolveHint />;
	}

	if (stackMatOn) {
		bottomInfo = <StackMat status={stackMatStatus} />;
	} else if (smartCubeSelected(context)) {
		if (
			context.smartCubeOnly &&
			(!context.smartCubeConnected || smartCubeMismatched(context))
		) {
			bottomInfo = (
				<StartInstructions>Connect a 3×3 smart cube to continue</StartInstructions>
			);
		} else if (context.smartCubePuzzle && smartCubeMismatched(context)) {
			bottomInfo = (
				<StartInstructions>
					Switch to <span>{getEventTypeName(context.smartCubePuzzle)}</span> to start
				</StartInstructions>
			);
		} else if (smartCubeNeedsSolve) {
			bottomInfo = (
				<StartInstructions>
					Solve <span>smart cube</span> to start
				</StartInstructions>
			);
		} else if (smartCanStart) {
			bottomInfo = (
				<StartInstructions>
					Turn <span>smart cube</span> to start
				</StartInstructions>
			);
		} else {
			bottomInfo = (
				<StartInstructions>
					Scramble <span>smart cube</span> to start
				</StartInstructions>
			);
		}
	}

	// The smart timer visual is centered on the time, so what's under the time can't count toward its height
	const hangBottomInfo = timerType === 'smarttimer';
	const besideSmartDevice = smartCubeSelected(context) || hangBottomInfo;

	let body: ReactNode = (
		<>
			<h1
				style={{
					fontSize: context.compact
						? 'min(4rem, 13vw)'
						: shortLandscape
							? `min(${timerTimeSize}px, 9.5vw${besideSmartDevice ? ', 16cqw' : ''})`
							: timerTimeSize + 'px',
					fontFamily: timerFontFamily + ', monospace',
				}}
				className={clsx(
					"text-text m-0 font-['Roboto_Mono',monospace] font-medium [text-shadow:0_1px_7px_rgba(0,0,0,0.2)]",
					{
						'mb-2.5': !hangBottomInfo,
						// Trims the box to the digits so its center is theirs, for whichever font and size. The padding gives
						// back the height the trim takes away
						'py-[0.4em] [text-box:trim-both_cap_alphabetic]': hangBottomInfo,
						'!text-warning': stackMatIdle && stackMatStatus === 'hands',
						'!text-success': stackMatIdle && stackMatStatus === 'ready',
					},
					mobileMode && 'select-none',
					inInspection && 'text-text/60',
					canStart && '!text-success',
					spaceTimerStarted && !canStart && '!text-warning',
					disabled && 'opacity-20',
				)}
			>
				{timeStr}
			</h1>
			<div
				className={clsx({
					'pointer-events-none opacity-10': context.timeStartedAt,
					'h-0 w-full *:mt-2.5': hangBottomInfo,
				})}
			>
				{bottomInfo}
			</div>
			{subTimerActions}
		</>
	);

	if (hideTime) {
		body = null;
	}

	return (
		<div
			className={clsx(
				'relative z-[1] flex w-full flex-col items-center justify-center p-0',
				besideSmartDevice && !mobileMode && 'w-1/2',
				mobileMode && 'select-none',
				context.focusMode && !mobileMode && !context.inDialog && 'h-screen !pt-0',
			)}
		>
			{body}
			{stackMatOn &&
				context.deviceSetup?.input === 'stackmat' &&
				createPortal(
					stackMatConnected(stackMatStatus) ? (
						<span className="text-emerald-300">Connected</span>
					) : (
						<StackMat status={stackMatStatus} />
					),
					context.deviceSetup.slot,
				)}
		</div>
	);
}
