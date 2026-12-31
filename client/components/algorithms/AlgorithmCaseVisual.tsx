import Cube3D from '@/components/algorithms/Cube3D';
import CustomVisual from '@/components/algorithms/CustomVisual';
import {getAlgorithmL2EDiagram} from '@/components/algorithms/util/l2e';
import {getAlgorithmPllDiagram} from '@/components/algorithms/util/pll';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {getF2LDiagram} from '@/shared/algorithms/f2l';
import {getEventTypeInfoById} from '@/util/cubes/util';
import React, {useMemo} from 'react';

const HIDDEN_COLOR = '#3F464F';
const EDGE_SIDE_STICKERS = [1, 8, 12, 19];
const GRID_RATIO = 1.15;

interface Props {
	algo: AlgorithmWithProgress;
	cubeletSize: number;
	isometricSize: number;
	rotate?: number;
	cornersOnly?: boolean;
}

export function getCubeletSize(eventType: string, diagramSize: number) {
	const cubeSize = getEventTypeInfoById(eventType)?.size ?? 3;
	return diagramSize / ((cubeSize + 1) * GRID_RATIO);
}

export default function AlgorithmCaseVisual({
	algo,
	cubeletSize,
	isometricSize,
	rotate,
	cornersOnly,
}: Props) {
	const pllDiagram = useMemo(() => getAlgorithmPllDiagram(algo), [algo]);
	const faces = useMemo(() => getF2LDiagram(algo) ?? getAlgorithmL2EDiagram(algo), [algo]);

	if (faces) {
		return <Cube3D faces={faces} size={isometricSize} />;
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
