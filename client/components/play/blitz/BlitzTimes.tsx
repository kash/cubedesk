import {BlitzSolve, blitzTimeMs} from '@/shared/blitz';
import {cn} from '@/util/cn';
import {getTimeString} from '@/util/time';
import React from 'react';

export default React.memo(function BlitzTimes({
	solves,
	recent = false,
}: {
	solves: BlitzSolve[];
	recent?: boolean;
}) {
	if (!solves.length) return null;
	const times = recent ? solves.slice(-5) : solves;

	return (
		<ol
			aria-label={recent ? 'Recent solve times' : 'Solve times'}
			className={cn('flex flex-wrap items-center justify-center tabular-nums', {
				'gap-3 sm:gap-5': recent,
				'bg-tmo-module/5 gap-x-4 gap-y-2 rounded-xl p-4 text-sm': !recent,
			})}
		>
			{times.map((solve) => (
				<li
					key={solve.startedAt}
					className={cn({
						'text-error': solve.penalty === 'DNF',
						'last:font-semibold': recent,
						'last:text-text': recent && solve.penalty !== 'DNF',
					})}
				>
					{solve.penalty === 'DNF' ? 'DNF' : getTimeString(blitzTimeMs(solve) / 1000)}
					{solve.penalty === '+2' && '+'}
				</li>
			))}
		</ol>
	);
});
