import {PllArrow} from '@/components/algorithms/util/pll';
import React from 'react';

interface Props {
	arrows: PllArrow[];
	cubeSize: number;
	edgeSize: number;
	cellSize: number;
	gap: number;
}

type Point = [number, number];

function getHead(tip: Point, unit: Point, length: number, width: number) {
	const base: Point = [tip[0] - unit[0] * length, tip[1] - unit[1] * length];
	const left: Point = [base[0] - unit[1] * (width / 2), base[1] + unit[0] * (width / 2)];
	const right: Point = [base[0] + unit[1] * (width / 2), base[1] - unit[0] * (width / 2)];
	return {base, points: [tip, left, right].map((point) => point.join(',')).join(' ')};
}

export default function PllArrows(props: Props) {
	const {arrows, cubeSize, edgeSize, cellSize, gap} = props;
	const size = edgeSize * 2 + cellSize * cubeSize + gap * (cubeSize + 1);
	const inset = cellSize * 0.1;
	const headLength = cellSize * 0.36;
	const headWidth = cellSize * 0.36;
	const headStroke = cellSize * 0.04;

	function getCenter([column, row]: [number, number]): Point {
		const offset = edgeSize + gap + cellSize / 2;
		return [offset + column * (cellSize + gap), offset + row * (cellSize + gap)];
	}

	return (
		<svg
			aria-hidden="true"
			className="pointer-events-none absolute inset-0 overflow-visible"
			width={size}
			height={size}
			viewBox={`0 0 ${size} ${size}`}
			fill="rgb(var(--primary-color))"
			stroke="rgb(var(--primary-color))"
			strokeWidth={cellSize * 0.13}
			strokeLinecap="round"
		>
			{arrows.map((arrow) => {
				const from = getCenter(arrow.from);
				const to = getCenter(arrow.to);
				const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
				const unit: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
				const end: Point = [to[0] - unit[0] * inset, to[1] - unit[1] * inset];
				const start: Point = [from[0] + unit[0] * inset, from[1] + unit[1] * inset];
				const endHead = getHead(end, unit, headLength, headWidth);
				const startHead = arrow.double
					? getHead(start, [-unit[0], -unit[1]], headLength, headWidth)
					: null;
				const lineStart = startHead?.base ?? start;

				return (
					<g key={`${arrow.from}-${arrow.to}`}>
						<line
							x1={lineStart[0]}
							y1={lineStart[1]}
							x2={endHead.base[0]}
							y2={endHead.base[1]}
						/>
						<polygon
							points={endHead.points}
							strokeWidth={headStroke}
							strokeLinejoin="round"
						/>
						{startHead && (
							<polygon
								points={startHead.points}
								strokeWidth={headStroke}
								strokeLinejoin="round"
							/>
						)}
					</g>
				);
			})}
		</svg>
	);
}
