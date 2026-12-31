import Cube3D from '@/components/trainer/Cube3D';
import CustomVisual from '@/components/trainer/CustomVisual';
import {getTrainerL2EDiagram} from '@/components/trainer/util/l2e';
import {getTrainerPllDiagram} from '@/components/trainer/util/pll';
import {TrainerAlgorithmExtended} from '@/db/trainer/init';
import {getEventTypeInfoById} from '@/util/cubes/util';
import React, {useMemo} from 'react';

const HIDDEN_COLOR = '#3F464F';
const EDGE_SIDE_STICKERS = [1, 8, 12, 19];
const GRID_RATIO = 1.15;

interface Props {
	algo: TrainerAlgorithmExtended;
	cubeletSize: number;
	isometricSize: number;
	rotate?: number;
	cornersOnly?: boolean;
}

export function getCubeletSize(eventType: string, diagramSize: number) {
	const cubeSize = getEventTypeInfoById(eventType)?.size ?? 3;
	return diagramSize / ((cubeSize + 1) * GRID_RATIO);
}

export default function TrainerCaseVisual({
	algo,
	cubeletSize,
	isometricSize,
	rotate,
	cornersOnly,
}: Props) {
	const pllDiagram = useMemo(() => getTrainerPllDiagram(algo), [algo]);
	const l2eDiagram = useMemo(() => getTrainerL2EDiagram(algo), [algo]);

	if (l2eDiagram) {
		return <Cube3D faces={l2eDiagram} size={isometricSize} />;
	}

	let colors: string | string[] = pllDiagram?.colors ?? algo.colors ?? '';
	if (cornersOnly && algo.event_type === '333' && typeof colors === 'string') {
		colors = colors
			.split(',')
			.map((color, index) => (EDGE_SIDE_STICKERS.includes(index) ? HIDDEN_COLOR : color));
	}

	return (
		<CustomVisual
			cubeletSize={cubeletSize}
			colors={colors}
			arrows={pllDiagram?.arrows}
			threeD={algo.three_d}
			rotate={rotate}
			eventType={algo.event_type}
		/>
	);
}
