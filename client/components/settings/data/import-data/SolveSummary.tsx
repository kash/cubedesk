import {rawMilliseconds} from '@/shared/import';
import {SolveInput} from '@/types/solve';
import {getTimeString} from '@/util/time';
import React from 'react';

export function countLabel(count: number, label: string) {
	return `${count.toLocaleString()} ${label}${count === 1 ? '' : 's'}`;
}

export default function SolveSummary({
	solves,
	skipped = 0,
}: {
	solves: SolveInput[];
	skipped?: number;
}) {
	let best = Infinity;
	let dnfs = 0;
	let plusTwos = 0;
	let splits = 0;
	let recordings = 0;
	for (const solve of solves) {
		if (solve.phase_splits_ms?.length) splits++;
		if (solve.smart_turns) recordings++;
		if (solve.dnf) {
			dnfs++;
			continue;
		}
		if (solve.plus_two) plusTwos++;
		best = Math.min(best, rawMilliseconds(solve) + (solve.plus_two ? 2000 : 0));
	}

	return (
		<div className="text-text/70 flex flex-wrap gap-x-3 text-xs leading-5 tabular-nums">
			<span>{countLabel(solves.length, 'solve')}</span>
			{solves.length > 0 && (
				<>
					<span>+2 × {plusTwos.toLocaleString()}</span>
					<span>DNF × {dnfs.toLocaleString()}</span>
					<span>PB {best === Infinity ? '—' : getTimeString(best / 1000, 3)}</span>
				</>
			)}
			{splits > 0 && <span>{splits.toLocaleString()} with splits</span>}
			{recordings > 0 && <span>{recordings.toLocaleString()} with smart cube moves</span>}
			{skipped > 0 && <span>{skipped.toLocaleString()} skipped</span>}
		</div>
	);
}
