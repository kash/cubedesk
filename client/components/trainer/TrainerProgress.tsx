import {TrainerAlgorithmExtended} from '@/db/trainer/init';
import React from 'react';

interface Props {
	algos: TrainerAlgorithmExtended[];
}

const SIZE = 28;
const STROKE = 4;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function TrainerProgress({algos}: Props) {
	const total = algos.length;
	const learned = algos.filter((algo) => algo.learning_state === 'learned').length;
	const learning = algos.filter((algo) => algo.learning_state === 'learning').length;

	if (!total || !(learned + learning)) return null;

	const learnedLength = (learned / total) * CIRCUMFERENCE;
	const learningLength = (learning / total) * CIRCUMFERENCE;
	const label = `${learned} of ${total} learned, ${learning} learning`;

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
					strokeDasharray={`${learningLength} ${CIRCUMFERENCE}`}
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
