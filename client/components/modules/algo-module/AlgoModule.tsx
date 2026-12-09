import AlgoVisual from '@/components/trainer/AlgoVisual';
import Cube3D from '@/components/trainer/Cube3D';
import CustomVisual from '@/components/trainer/CustomVisual';
import LearningStateMenu from '@/components/trainer/trainer-algo/LearningStateMenu';
import TrainerFavButton from '@/components/trainer/trainer-algo/TrainerFavButton';
import {cleanTrainerAlgorithm} from '@/components/trainer/util/clean';
import {getTrainerL2EDiagram} from '@/components/trainer/util/l2e';
import {getTrainerPllDiagram} from '@/components/trainer/util/pll';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {TrainerAlgorithmExtended} from '@/db/trainer/init';
import {fetchTrainerAlgorithmById} from '@/db/trainer/query';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useToggle} from '@/util/hooks/useToggle';
import {useTrainerDb} from '@/util/hooks/useTrainerDb';
import React, {useMemo} from 'react';

interface Props {
	algoExt: TrainerAlgorithmExtended;
}

export default function AlgoModule(props: Props) {
	useTrainerDb();
	const algoExt = fetchTrainerAlgorithmById(props.algoExt.id) ?? props.algoExt;

	const [showSolution, toggleShowSolution] = useToggle(false);

	const algo = cleanTrainerAlgorithm(algoExt);
	const eventType = getEventTypeInfoById(algoExt.event_type);
	const pllDiagram = useMemo(() => getTrainerPllDiagram(algoExt), [algoExt]);
	const l2eDiagram = useMemo(() => getTrainerL2EDiagram(algoExt), [algoExt]);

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
							{l2eDiagram ? (
								<Cube3D faces={l2eDiagram} size={90} />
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
						<TrainerFavButton algoExt={algoExt} />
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
