import {getEliminationTarget} from '@/client/shared/game-logic/elimination';
import {MatchConst} from '@/client/shared/match/consts';
import {GameContext} from '@/components/play/game/Game';
import GameExitButton from '@/components/play/game/GameExitButton';
import {EliminationIcon} from '@/components/play/game/GameIcons';
import SolveInfoDialog from '@/components/solve-info/SolveInfoDialog';
import {useTimerContext} from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogTitle, DialogTrigger} from '@/components/ui/dialog';
import {MatchSolve} from '@/types/solve';
import {cn} from '@/util/cn';
import {getTimeString} from '@/util/time';
import {ArrowCounterClockwise, CaretRight, ClockCounterClockwise, Play} from 'phosphor-react';
import React, {useContext, useState} from 'react';

export function RunHistory() {
	const {solves} = useContext(GameContext);
	const {timeStartedAt, inInspection} = useTimerContext();
	if (!solves.length || timeStartedAt || inInspection) return null;
	return (
		<Dialog>
			<DialogTrigger asChild>
				<Button variant="outline" aria-label="Run history" className="px-2.5 sm:px-3">
					<ClockCounterClockwise weight="bold" />
					<span className="hidden sm:inline">Run history</span>
				</Button>
			</DialogTrigger>
			<DialogContent width={540}>
				<DialogTitle className="mb-6">Run history</DialogTitle>
				<Rounds />
			</DialogContent>
		</Dialog>
	);
}

export function RunResults({cleared}: {cleared: number}) {
	const {solves, startGame, retrySolve} = useContext(GameContext);
	const failed = solves[cleared];
	const {targetTime} = getEliminationTarget(cleared);
	const over = failed.time - targetTime;
	return (
		<div className="relative flex min-h-full flex-col">
			<div className="flex justify-end p-5">
				<GameExitButton />
			</div>
			<div className="motion-safe:animate-in motion-safe:slide-in-from-bottom-3 mx-auto my-auto flex w-full max-w-xl flex-col items-center gap-6 px-5 pt-8 pb-16 duration-300">
				<div role="status" className="text-center">
					<EliminationIcon className="motion-safe:animate-in motion-safe:slide-in-from-top-6 mx-auto mb-3 size-20 drop-shadow-[0_4px_24px_#3185ff55] duration-500" />
					<div className="text-error text-sm font-semibold tracking-widest uppercase">
						Eliminated
					</div>
					<h2 className="my-2 text-4xl font-semibold tracking-tight sm:text-5xl">
						{cleared} {cleared === 1 ? 'round' : 'rounds'} cleared
					</h2>
					<p className="text-text/65 text-base">
						{failed.dnf
							? 'DNF'
							: over < 0.01
								? 'Less than 0.01s over'
								: getTimeString(over, 2) + 's over'}{' '}
						on round {cleared + 1}
					</p>
				</div>
				<Rounds />
				<div className="flex w-full gap-3">
					<Button variant="outline" className="h-12 flex-1" onClick={retrySolve}>
						<ArrowCounterClockwise weight="bold" /> Retry round
					</Button>
					<Button className="h-12 flex-1" onClick={startGame}>
						<Play weight="fill" /> New run
					</Button>
				</div>
			</div>
		</div>
	);
}

function Rounds() {
	const {solves} = useContext(GameContext);
	const [selected, setSelected] = useState<MatchSolve | null>(null);
	return (
		<div className="w-full">
			<div className="text-text/55 grid grid-cols-[3rem_1fr_4rem_4rem_1rem] items-center gap-2 px-2 pb-2 text-right text-xs font-medium sm:gap-4">
				<span className="text-left">Round</span>
				<span />
				<span>Solve</span>
				<span>Target</span>
			</div>
			<div className="border-tmo-module/10 divide-tmo-module/10 max-h-[38dvh] divide-y overflow-y-auto border-y">
				{solves
					.map((solve, index) => {
						const {targetTime, percent} = getEliminationTarget(index);
						const failed = solve.dnf || solve.time > targetTime;
						const width =
							(100 * Math.max(0, solve.time)) /
							MatchConst.ELIMINATION_START_TIME_SECONDS;
						return (
							<button
								type="button"
								key={solve.id}
								onClick={() => setSelected(solve)}
								className="text-text hover:bg-tmo-module/5 grid w-full grid-cols-[3rem_1fr_4rem_4rem_1rem] items-center gap-2 px-2 py-3.5 text-right text-sm tabular-nums sm:gap-4"
							>
								<span className="text-text/60 text-left">{index + 1}</span>
								<div className="relative h-2" aria-hidden>
									<div
										className="absolute h-full rounded-sm bg-blue-400/25"
										style={{width: percent + '%'}}
									/>
									<div
										className={cn('absolute h-full rounded-sm bg-blue-400', {
											'bg-error': failed,
										})}
										style={{
											width:
												(solve.dnf ? percent : Math.min(width, 100)) + '%',
										}}
									/>
									<div
										className="bg-text/80 absolute top-1/2 h-3.5 w-px -translate-y-1/2"
										style={{left: percent + '%'}}
									/>
								</div>
								<span className={cn('font-semibold', {'text-error': failed})}>
									{getTimeString(solve.time)}
									{solve.plus_two && '+'}
								</span>
								<span className="text-text/60">{getTimeString(targetTime)}</span>
								<CaretRight className="text-text/45" />
							</button>
						);
					})
					.reverse()}
			</div>
			<SolveInfoDialog
				solve={selected}
				disabled
				onOpenChange={(open) => {
					if (!open) setSelected(null);
				}}
			/>
		</div>
	);
}
