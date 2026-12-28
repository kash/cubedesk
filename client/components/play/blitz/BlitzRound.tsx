import BlitzClock from '@/components/play/blitz/BlitzClock';
import {getNewScramble} from '@/components/timer/helpers/scramble';
import FirstSolveHint from '@/components/timer/time-display/FirstSolveHint';
import Timer, {useTimerContext} from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {blitzRemainingMs, blitzScore, BlitzSolve} from '@/shared/blitz';
import {Solve} from '@/types/solve';
import {useSettings} from '@/util/hooks/useSettings';
import React, {useEffect, useState} from 'react';

type Attempt = BlitzSolve & {cancelled?: boolean};

interface Props {
	best: number;
	onFinish: (solves: BlitzSolve[]) => void;
}

export default function BlitzRound({best, onFinish}: Props) {
	const [solves, setSolves] = useState<Attempt[]>([]);
	const [scramble, setScramble] = useState('');
	const [failed, setFailed] = useState(false);
	const remaining = blitzRemainingMs(solves);
	const last = solves.at(-1);

	useEffect(() => {
		if (failed) return;
		let active = true;
		void getNewScramble('333').then(
			(value) => {
				if (active) setScramble(value);
			},
			() => {
				if (active) setFailed(true);
			},
		);
		return () => {
			active = false;
		};
	}, [solves.length, failed]);

	function update(next: Attempt[]) {
		const left = blitzRemainingMs(next);
		if (left <= 0) {
			onFinish(left < 0 ? next.slice(0, -1) : next);
			return;
		}
		if (next.length !== solves.length) setScramble('');
		setSolves(next);
	}

	function onSolve(solve: Solve) {
		if (!scramble || !solve.raw_time || solve.started_at === null) return;
		update([
			...solves,
			{
				ms: Math.round(solve.raw_time * 1000),
				penalty: solve.dnf ? 'DNF' : solve.plus_two ? '+2' : null,
				scramble,
				startedAt: solve.started_at,
			},
		]);
	}

	function applyPenalty(penalty: BlitzSolve['penalty']) {
		if (!last || last.cancelled) return;
		update([...solves.slice(0, -1), {...last, penalty}]);
	}

	return (
		<>
			<BlitzClock
				best={best}
				score={blitzScore(solves)}
				remaining={remaining}
				onExpire={() => onFinish(solves)}
				onCancel={(startedAt, ms) =>
					update([...solves, {ms, startedAt, scramble, penalty: 'DNF', cancelled: true}])
				}
			/>
			{failed ? (
				<div className="flex h-full items-center justify-center">
					<Button onClick={() => setFailed(false)}>Retry loading scramble</Button>
				</div>
			) : (
				<Timer
					inDialog
					focusMode
					ignorePbEvents
					timerLayout="bottom"
					headerOptions={{hide: true, hideManualEntry: true}}
					eventType="333"
					scrambleLocked
					hideScrambleActions
					disabled={!scramble}
					scramble={scramble}
					solvesFilter={{}}
					subTimerActions={<LastSolve last={last} onPenalty={applyPenalty} />}
					onSolve={onSolve}
				/>
			)}
		</>
	);
}

function LastSolve({
	last,
	onPenalty,
}: {
	last?: Attempt;
	onPenalty: (penalty: BlitzSolve['penalty']) => void;
}) {
	const {timeStartedAt, inInspection} = useTimerContext();
	const keyboard = useSettings('timer_type') === 'keyboard';
	if (timeStartedAt || inInspection) return null;
	if (last?.cancelled) return <span className="text-text/60">Canceled · DNF</span>;
	if (!last) return keyboard ? <FirstSolveHint /> : null;
	return (
		<div className="mt-2 flex items-center gap-2">
			{(['+2', 'DNF'] as const).map((penalty) => (
				<Button
					key={penalty}
					size="sm"
					variant={last.penalty === penalty ? 'default' : 'secondary'}
					aria-pressed={last.penalty === penalty}
					onClick={() => onPenalty(last.penalty === penalty ? null : penalty)}
				>
					{penalty}
				</Button>
			))}
		</div>
	);
}
