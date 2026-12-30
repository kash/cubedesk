import AlgoVisual from '@/components/trainer/AlgoVisual';
import {Separator} from '@/components/ui/separator';
import {fetchTrainerAlgorithmById} from '@/db/trainer/query';
import {SolveAnalysis} from '@/types/solve';
import {useTrainerDb} from '@/util/hooks/useTrainerDb';
import React from 'react';

interface Props {
	solve: SolveAnalysis;
}

export default function LLTrainer({solve}: Props) {
	useTrainerDb();
	const cases = solve.solve_method_steps?.flatMap((step) => {
		const key = step.oll_case_key ?? step.pll_case_key;
		const algorithm = key && fetchTrainerAlgorithmById(key);
		return algorithm ? [{title: step.oll_case_key ? 'OLL' : 'PLL', algorithm}] : [];
	});
	if (!cases?.length) return null;

	return (
		<>
			<Separator className="my-6" />
			<div className="flex flex-row items-start">
				{cases.map(({title, algorithm}) => (
					<div key={title} className="w-1/2">
						<h3 className="text-text mt-0 mb-5 text-[1.1rem] font-semibold">{title}</h3>
						<AlgoVisual
							colors={algorithm.colors ?? undefined}
							rotate={algorithm.rotate ?? undefined}
							eventType={algorithm.event_type}
						/>
						<p className="text-text my-[7px]">{algorithm.name}</p>
					</div>
				))}
			</div>
		</>
	);
}
