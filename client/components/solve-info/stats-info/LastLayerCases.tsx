import AlgoVisual from '@/components/algorithms/AlgoVisual';
import {Separator} from '@/components/ui/separator';
import {fetchAlgorithmById} from '@/db/algorithms/query';
import {SolveAnalysis} from '@/types/solve';
import {useAlgorithmDb} from '@/util/hooks/useAlgorithmDb';
import React from 'react';

interface Props {
	solve: SolveAnalysis;
}

export default function LastLayerCases({solve}: Props) {
	useAlgorithmDb();
	const cases = solve.solve_method_steps?.flatMap((step) => {
		const key = step.oll_case_key ?? step.pll_case_key ?? step.case_key;
		const algorithm = key && fetchAlgorithmById(key);
		return algorithm ? [{title: step.step_name.toUpperCase(), algorithm}] : [];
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
