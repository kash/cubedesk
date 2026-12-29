import {getEliminationTarget} from '@/client/shared/game-logic/elimination';
import {MatchConst} from '@/client/shared/match/consts';
import Bridge from '@/components/play/elimination/Bridge';
import {RunHistory, RunResults} from '@/components/play/elimination/RunHistory';
import {GameContext} from '@/components/play/game/Game';
import {EliminationIcon} from '@/components/play/game/GameIcons';
import {SinglePlayerRound, SinglePlayerTitle} from '@/components/play/game/SinglePlayer';
import {PenaltyButtons} from '@/components/play/target/TargetTimes';
import {TimerProps} from '@/components/timer/@types/interfaces';
import FirstSolveHint from '@/components/timer/time-display/FirstSolveHint';
import Timer, {useTimerContext} from '@/components/timer/Timer';
import {Dialog, DialogContent} from '@/components/ui/dialog';
import {cn} from '@/util/cn';
import {useSettings} from '@/util/hooks/useSettings';
import {getTimeString} from '@/util/time';
import {CheckCircle, TrendDown} from 'phosphor-react';
import React, {ReactNode, useContext} from 'react';
import './elimination.css';

export default function EliminationGame({
	timerParams,
	cleared,
}: {
	timerParams: TimerProps;
	cleared: number;
}) {
	const {closeTimer, scramble} = useContext(GameContext);

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) closeTimer();
			}}
		>
			<DialogContent
				fullSize
				noPadding
				hideCloseButton
				aria-describedby={undefined}
				className="elimination border-0"
			>
				<SinglePlayerTitle>
					<EliminationIcon className="size-7" /> Elimination
				</SinglePlayerTitle>
				{timerParams.disabled ? (
					<RunResults cleared={cleared} />
				) : (
					<Timer
						{...timerParams}
						customLayout={EliminationRound}
						disabled={!scramble}
						hideScrambleActions
						headerOptions={{
							...timerParams.headerOptions,
							customHeadersRight: <RunHistory />,
						}}
					/>
				)}
			</DialogContent>
		</Dialog>
	);
}

function EliminationRound({children}: {children: ReactNode}) {
	const {timeIndex, solves} = useContext(GameContext);
	const {timeStartedAt, inInspection, manualEntry, focusMode, finalTime} = useTimerContext();
	const keyboard = useSettings('timer_type') === 'keyboard';
	const inspection = useSettings('inspection');
	const resetAfterSolve = useSettings('zero_out_time_after_solve');
	const last = solves.at(-1);
	const {targetTime} = getEliminationTarget(timeIndex);
	const margin = last ? getEliminationTarget(timeIndex - 1).targetTime - last.time : 0;
	const showLastTime =
		manualEntry || resetAfterSolve || last?.plus_two || !finalTime || finalTime < 0;
	const next = getEliminationTarget(timeIndex + 1).targetTime;
	const active = !!timeStartedAt || inInspection;

	return (
		<SinglePlayerRound className={cn('elimination-round', {'elimination-manual': manualEntry})}>
			<div className="flex w-full flex-col items-center">
				{children}
				<div className="flex min-h-9 items-center justify-center gap-2 text-sm">
					{!active && last ? (
						<>
							<span
								key={last.id}
								role="status"
								className="text-success motion-safe:animate-in motion-safe:slide-in-from-bottom-1 flex items-center gap-1.5 font-medium tabular-nums"
							>
								<CheckCircle weight="fill" className="size-5" />
								{showLastTime && (
									<span>
										{getTimeString(last.time)}
										{last.plus_two && '+'} ·{' '}
									</span>
								)}
								{margin < 0.01
									? 'Right on target'
									: getTimeString(margin, 2) + 's to spare'}
							</span>
							<PenaltyButtons solve={last} />
						</>
					) : !active && keyboard && !inspection && !manualEntry ? (
						<FirstSolveHint />
					) : null}
				</div>
			</div>
			<div className="elimination-stage">
				<div className="elimination-stats" aria-live="polite">
					<div>
						<span>Round</span>
						<strong>{timeIndex + 1}</strong>
					</div>
					<div>
						<span>Time to beat</span>
						<strong className="elimination-target">{getTimeString(targetTime)}</strong>
					</div>
				</div>
				{!focusMode && <Bridge target={targetTime} />}
				<div
					className={cn(
						'text-text/55 flex items-center justify-center gap-2 text-sm tabular-nums',
						{invisible: active, '[@media(max-height:690px)]:hidden': manualEntry},
					)}
				>
					<TrendDown weight="bold" className="size-4" />
					{MatchConst.ELIMINATION_CHANGE_RATE_PERCENT}% faster each round
					<span className="text-text/25 mx-1">·</span>
					Next {getTimeString(next)}
				</div>
			</div>
		</SinglePlayerRound>
	);
}
