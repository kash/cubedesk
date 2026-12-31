import {countLearningStates} from '@/components/algorithms/util/groups';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import React from 'react';

interface Props {
	algos: AlgorithmWithProgress[];
}

const SIZE = 28;
const STROKE = 4;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function AlgorithmProgress({algos}: Props) {
	const {learned, notLearned, total} = countLearningStates(algos);
	if (!total || !(learned + notLearned)) return null;

	const learnedLength = (learned / total) * CIRCUMFERENCE;
	const notLearnedLength = (notLearned / total) * CIRCUMFERENCE;
	const label = `${learned} of ${total} learned, ${notLearned} not learned`;

	return (
		<div className="flex items-center gap-2" role="img" aria-label={label} title={label}>
			<svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="-rotate-90">
				<circle
					cx={SIZE / 2}
					cy={SIZE / 2}
					r={RADIUS}
					fill="none"
					strokeWidth={STROKE}
					className="stroke-text/10"
				/>
				<circle
					cx={SIZE / 2}
					cy={SIZE / 2}
					r={RADIUS}
					fill="none"
					strokeWidth={STROKE}
					strokeDasharray={`${notLearnedLength} ${CIRCUMFERENCE}`}
					strokeDashoffset={-learnedLength}
					className="stroke-amber-500"
				/>
				<circle
					cx={SIZE / 2}
					cy={SIZE / 2}
					r={RADIUS}
					fill="none"
					strokeWidth={STROKE}
					strokeDasharray={`${learnedLength} ${CIRCUMFERENCE}`}
					className="stroke-green-500"
				/>
			</svg>
			<span className="text-sm whitespace-nowrap" aria-hidden>
				<span className="font-semibold">{learned}</span>
				<span className="text-text/60">{`/${total} learned`}</span>
			</span>
		</div>
	);
}
