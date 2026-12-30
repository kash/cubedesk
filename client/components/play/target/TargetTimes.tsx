import {PlayerStatus} from '@/client/shared/match/types';
import {GameContext} from '@/components/play/game/Game';
import {MatchContext} from '@/components/play/match/Match';
import SolveInfoDialog from '@/components/solve-info/SolveInfoDialog';
import {Button} from '@/components/ui/button';
import {updateSoloGameSolve} from '@/db/solves/update';
import {isMatchGuest} from '@/shared/match/consts';
import {MatchSolve} from '@/types/solve';
import {cn} from '@/util/cn';
import {getTimeString} from '@/util/time';
import {toastError} from '@/util/toast';
import {trpc} from '@/util/trpc';
import {clsx} from 'clsx';
import React, {ReactNode, useContext} from 'react';

const solveInfoClasses =
	'flex flex-row items-center p-0 text-right text-base font-bold whitespace-pre';

interface Props {
	reverse?: boolean;
}

// Left-most module that shows list of times
export default function TargetTimes(props: Props) {
	const [selectedSolve, setSelectedSolve] = React.useState<MatchSolve | null>(null);

	const gameContext = useContext(GameContext);
	const matchContext = useContext(MatchContext);
	const {playerId} = gameContext;

	const {reverse} = props;
	const match = matchContext?.match ?? undefined;
	const {timeIndex, getSolveRowInfo, solves} = gameContext;

	const opponent = match?.participants?.find(
		(player) => player.user_id === selectedSolve?.user_id && player.user_id !== playerId,
	)?.user;

	const targetTimeCount = timeIndex + 1;
	const body = new Array(targetTimeCount);

	for (let i = 0; i < targetTimeCount; i += 1) {
		const {id, indexText, solveDescription, targetTime, solve, solveStatus} = getSolveRowInfo(
			playerId,
			i,
			solves,
			match,
		);
		const failed = solveStatus === PlayerStatus.Lost;

		let actions: ReactNode = null;
		let solveInfo: ReactNode = <span />;
		if (solve) {
			let targetSuffix: ReactNode = null;
			if (targetTime) {
				targetSuffix = <span className="text-text/60"> / {getTimeString(targetTime)}</span>;
			}

			const time = getTimeString(solve.time);
			const dnf = solve.dnf;
			const plusTwo = solve.plus_two;
			const tie = solveStatus === PlayerStatus.Tie;

			solveInfo = (
				<Button
					variant="ghost"
					onClick={() => setSelectedSolve(solve)}
					className={cn(
						'h-auto p-0 font-normal whitespace-normal hover:bg-transparent',
						clsx(solveInfoClasses, 'text-secondary', {
							'text-warning': plusTwo,
							'text-error': failed || dnf,
							'text-secondary': tie,
						}),
					)}
				>
					{time}
					{targetSuffix}
				</Button>
			);

			if (i === timeIndex - 1) {
				actions = <PenaltyButtons solve={solve} />;
			}
		} else if (targetTime) {
			solveInfo = (
				<span className={clsx(solveInfoClasses, 'text-text/60')}>
					/ {getTimeString(targetTime)}
				</span>
			);
		}

		const content = (
			<div
				className="grid h-[30px] grid-cols-[1fr_135px] flex-row items-center justify-between px-1.5"
				key={id}
			>
				<div className="text-text text-left font-semibold">
					{indexText}{' '}
					<span className="text-inherit opacity-[0.45]">{solveDescription}</span>
				</div>
				<div className="flex flex-row items-center justify-end">
					{actions}
					{solveInfo}
				</div>
			</div>
		);

		if (reverse) {
			body[targetTimeCount - i - 1] = content;
		} else {
			body[i] = content;
		}

		if (
			i === targetTimeCount - 2 &&
			solveStatus !== PlayerStatus.Won &&
			solveStatus !== PlayerStatus.Lost &&
			solveStatus !== PlayerStatus.Tie
		) {
			break;
		}
	}

	return (
		<>
			<div className="flex h-full w-full flex-col justify-start">
				<div className="overflow-y-auto">{body}</div>
			</div>
			<SolveInfoDialog
				solve={selectedSolve}
				publicUser={opponent}
				disabled
				onOpenChange={(open) => {
					if (!open) setSelectedSolve(null);
				}}
			/>
		</>
	);
}

export function PenaltyButtons({solve}: {solve: MatchSolve}) {
	const {setSolves, playerId} = useContext(GameContext);
	const context = useContext(MatchContext);
	const match = context?.match;
	const [saving, setSaving] = React.useState(false);
	if (
		match?.match_session?.rated ||
		match?.ended_at ||
		context?.spectating ||
		solve.user_id !== playerId ||
		solve.plus_two ||
		solve.dnf
	)
		return null;

	async function apply(penalty: 'dnf' | 'plus_two') {
		setSaving(true);
		try {
			if (match && isMatchGuest(playerId)) {
				await trpc.match.guestSolve.mutate({
					matchId: match.id,
					sessionId: match.match_session_id,
					change: {kind: 'penalty', solveId: solve.id, penalty},
				});
			} else if (match) {
				await trpc.solve.applyMatchPenalty.mutate({
					matchId: match.id,
					solveId: solve.id,
					penalty,
				});
			} else {
				const updated = {...solve, [penalty]: true};
				await updateSoloGameSolve(updated, {[penalty]: true});
				setSolves((solves) => solves.map((s) => (s.id === updated.id ? updated : s)));
			}
		} catch (error) {
			toastError(error instanceof Error ? error.message : 'Could not apply penalty.');
		} finally {
			setSaving(false);
		}
	}

	return (
		<div className="flex items-center">
			<Button
				variant="ghost"
				title="Plus two solve"
				size="sm"
				disabled={saving}
				onClick={() => apply('plus_two')}
			>
				+2
			</Button>
			<Button
				variant="ghost"
				title="DNF solve"
				size="sm"
				disabled={saving}
				onClick={() => apply('dnf')}
			>
				DNF
			</Button>
		</div>
	);
}
