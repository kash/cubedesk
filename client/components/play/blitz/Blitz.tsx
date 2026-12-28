import BlitzRound from '@/components/play/blitz/BlitzRound';
import GameCard from '@/components/play/game/GameCard';
import {Button} from '@/components/ui/button';
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogTitle,
	DialogTrigger,
} from '@/components/ui/dialog';
import {blitzScore, BlitzSolve, blitzTimeMs} from '@/shared/blitz';
import {generateUUID} from '@/shared/code';
import {GameType} from '@/shared/match/consts';
import {api} from '@/util/api';
import {getTimeString} from '@/util/time';
import {ArrowsClockwise, Timer, Trophy} from 'phosphor-react';
import React, {useState} from 'react';

interface Result {
	solves: BlitzSolve[];
	previousBest?: number;
}

export default function Blitz() {
	const {data: best = 0} = api.game.blitzBest.useQuery();
	const utils = api.useUtils();
	const save = api.game.finishBlitz.useMutation({
		onSuccess: ({best}) => {
			utils.game.blitzBest.setData(undefined, (old) => Math.max(old ?? 0, best));
		},
	});
	const [open, setOpen] = useState(false);

	function finish(solves: BlitzSolve[]) {
		save.mutate({id: generateUUID(), solves});
	}

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				setOpen(next);
				if (!next) save.reset();
			}}
		>
			<GameCard gameType={GameType.BLITZ}>
				<DialogTrigger asChild>
					<Button size="lg" className="w-full">
						Play Blitz
					</Button>
				</DialogTrigger>
				{best > 0 && (
					<span className="text-text/70 flex items-center justify-center gap-1.5 text-sm">
						<Trophy weight="fill" className="text-amber-500" />
						Personal best · {best}
					</span>
				)}
			</GameCard>
			<DialogContent fullSize noPadding aria-describedby={undefined}>
				<DialogTitle className="sr-only">Blitz</DialogTitle>
				{save.variables ? (
					<div className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-6 px-6 py-16 text-center">
						<BlitzResult
							solves={save.variables.solves}
							previousBest={save.data?.previousBest}
						/>
						{save.isPending && (
							<p role="status" className="text-text/60 text-sm">
								Saving result…
							</p>
						)}
						{save.isError && (
							<Button variant="secondary" onClick={() => save.mutate(save.variables)}>
								Retry saving result
							</Button>
						)}
						<div className="flex flex-col gap-3 min-[380px]:flex-row">
							<DialogClose asChild>
								<Button
									variant="secondary"
									size="lg"
									className="min-[380px]:flex-1"
								>
									Back to Play
								</Button>
							</DialogClose>
							<Button size="lg" className="min-[380px]:flex-1" onClick={save.reset}>
								<ArrowsClockwise weight="bold" /> Play again
							</Button>
						</div>
					</div>
				) : (
					<BlitzRound best={best} onFinish={finish} />
				)}
			</DialogContent>
		</Dialog>
	);
}

function BlitzResult({solves, previousBest}: Result) {
	const score = blitzScore(solves);
	const record = previousBest !== undefined && score > previousBest;
	return (
		<>
			<div role="status">
				<div className="text-text/65 flex items-center justify-center gap-2 font-medium">
					<Timer weight="fill" className="text-violet-500" /> Blitz · Time’s up
				</div>
				<h2 className="mt-4 text-5xl font-semibold tracking-tight">
					{score} {score === 1 ? 'solve' : 'solves'}
				</h2>
				{(record || !!previousBest) && (
					<p className="mt-3 flex items-center justify-center gap-2 font-medium">
						<Trophy weight="fill" className="text-amber-500" />
						{record ? 'New personal best!' : `Personal best · ${previousBest}`}
					</p>
				)}
			</div>
			{solves.length > 0 && (
				<ol
					aria-label="Solve times"
					className="bg-tmo-module/5 flex flex-wrap justify-center gap-x-4 gap-y-2 rounded-xl p-4 text-sm tabular-nums"
				>
					{solves.map((solve, index) => (
						<li key={index}>
							{solve.penalty === 'DNF'
								? 'DNF'
								: getTimeString(blitzTimeMs(solve) / 1000)}
							{solve.penalty === '+2' && '+'}
						</li>
					))}
				</ol>
			)}
		</>
	);
}
