import AlgorithmFavButton from '@/components/algorithms/algorithm-case/AlgorithmFavButton';
import LearningStateMenu from '@/components/algorithms/algorithm-case/LearningStateMenu';
import AlgoVisual from '@/components/algorithms/AlgoVisual';
import Cube3D from '@/components/algorithms/Cube3D';
import CustomVisual from '@/components/algorithms/CustomVisual';
import {cleanAlgorithm} from '@/components/algorithms/util/clean';
import {getAlgorithmL2EDiagram} from '@/components/algorithms/util/l2e';
import {getAlgorithmPllDiagram} from '@/components/algorithms/util/pll';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {fetchAlgorithmById} from '@/db/algorithms/query';
import {getF2LDiagram} from '@/shared/algorithms/f2l';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useAlgorithmDb} from '@/util/hooks/useAlgorithmDb';
import {useToggle} from '@/util/hooks/useToggle';
import React, {useMemo} from 'react';

interface Props {
	algoExt: AlgorithmWithProgress;
}

export default function AlgoModule(props: Props) {
	useAlgorithmDb();
	const algoExt = fetchAlgorithmById(props.algoExt.id) ?? props.algoExt;

	const [showSolution, toggleShowSolution] = useToggle(false);

	const algo = cleanAlgorithm(algoExt);
	const eventType = getEventTypeInfoById(algoExt.event_type);
	const pllDiagram = useMemo(() => getAlgorithmPllDiagram(algoExt), [algoExt]);
	const faces = useMemo(
		() => getF2LDiagram(algoExt) ?? getAlgorithmL2EDiagram(algoExt),
		[algoExt],
	);

	return (
		<>
			<div className="relative box-border h-full p-2.5">
				<div className="relative h-full w-full">
					<div className="flex flex-row justify-between">
						<div className="box-border pr-2.5">
							<div className="mb-[15px] flex flex-row items-start gap-2.5 opacity-50">
								<Badge variant="unfilled">
									{eventType?.name ?? algoExt.event_type}
								</Badge>
								<Badge variant="unfilled">{algoExt.algo_type}</Badge>
							</div>
							<h3>{algo.name}</h3>
							{showSolution && <p>{algo.solution}</p>}
						</div>
						<div>
							{faces ? (
								<Cube3D faces={faces} size={90} />
							) : algo.three_d ? (
								<div className="flex min-h-[90px] min-w-[90px] justify-center">
									<CustomVisual
										cubeletSize={18}
										colors={algo.colors ?? ''}
										threeD
										rotate={algo.rotate ?? undefined}
										eventType={algo.event_type}
									/>
								</div>
							) : (
								<AlgoVisual
									colors={pllDiagram?.colors ?? algo.colors ?? undefined}
									arrows={pllDiagram?.arrows}
									rotate={algo.rotate ?? undefined}
									eventType={algo.event_type}
								/>
							)}
						</div>
					</div>

					<div className="absolute bottom-0 left-0 flex flex-row items-center gap-2.5">
						<AlgorithmFavButton algoExt={algoExt} />
						<Button
							variant={showSolution ? 'default' : 'secondary'}
							onClick={() => toggleShowSolution()}
							aria-pressed={showSolution}
						>
							{showSolution ? 'Hide solution' : 'Show solution'}
						</Button>
						<LearningStateMenu algoExt={algoExt} />
					</div>
				</div>
			</div>
		</>
	);
}
