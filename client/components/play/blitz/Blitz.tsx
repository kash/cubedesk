import BlitzRound from '@/components/play/blitz/BlitzRound';
import BlitzTimes from '@/components/play/blitz/BlitzTimes';
import GameCard from '@/components/play/game/GameCard';
import GameExitButton from '@/components/play/game/GameExitButton';
import {BlitzIcon} from '@/components/play/game/GameIcons';
import {SinglePlayerTitle} from '@/components/play/game/SinglePlayer';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogTrigger} from '@/components/ui/dialog';
import {blitzScore, BlitzSolve} from '@/shared/blitz';
import {generateUUID} from '@/shared/code';
import {GameType} from '@/shared/match/consts';
import {api} from '@/util/api';
import {ArrowsClockwise, Trophy} from 'phosphor-react';
import React, {useState} from 'react';
import './blitz.css';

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
			<DialogTrigger asChild>
				<GameCard gameType={GameType.BLITZ} best={best} />
			</DialogTrigger>
			<DialogContent
				fullSize
				noPadding
				hideCloseButton
				aria-describedby={undefined}
				className="blitz overflow-x-hidden overflow-y-auto border-0"
			>
				<SinglePlayerTitle>
					<BlitzIcon className="size-7" /> Blitz
				</SinglePlayerTitle>
				{save.variables ? (
					<div className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-6 px-6 pt-24 pb-16 text-center">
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
							<GameExitButton size="lg" className="min-[380px]:flex-1" />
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
				<BlitzIcon className="motion-safe:animate-in motion-safe:zoom-in-75 mx-auto mb-4 size-20 drop-shadow-[0_4px_24px_#8b5cf688] duration-300" />
				<div className="blitz-accent text-sm font-semibold tracking-widest uppercase">
					Time’s up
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
			<BlitzTimes solves={solves} />
		</>
	);
}
