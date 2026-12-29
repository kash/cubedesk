import ClockSvg from '@/components/modules/scramble/ClockSvg';
import {COLOR_MAP} from '@/components/modules/scramble/ScrambleVisual';
import {cn} from '@/util/cn';
import {ClockVisual} from '@/util/scramble/visual/clock';
import {Point, PuzzleVisual} from '@/util/scramble/visual/geometry';
import CSS from 'csstype';
import React from 'react';

export type PuzzleSvgVisual = PuzzleVisual | ClockVisual;

interface Props {
	visual: PuzzleSvgVisual;
	width?: string;
	frontFace?: boolean;
}

const pointStrings = new WeakMap<Point[], string>();

function svgPoints(points: Point[]) {
	let text = pointStrings.get(points);
	if (text === undefined) {
		text = points.map((point) => point.join(',')).join(' ');
		pointStrings.set(points, text);
	}
	return text;
}

export default function PuzzleSvg(props: Props) {
	const {visual, width, frontFace} = props;

	const style: CSS.Properties = {};
	if (frontFace && width) {
		style.width = width;
		style.height = width;
	}

	const className = cn('max-h-full', {
		'h-full w-full': frontFace && !width,
		'w-full max-w-[320px]': !frontFace,
	});
	if ('front' in visual) {
		return (
			<ClockSvg visual={visual} frontFace={frontFace} className={className} style={style} />
		);
	}

	return (
		<svg viewBox={`0 0 ${visual.width} ${visual.height}`} className={className} style={style}>
			{visual.polygons.map((polygon, index) => {
				const color = COLOR_MAP[polygon.color];
				return (
					<polygon
						key={index}
						points={svgPoints(polygon.points)}
						fill={color}
						stroke={color}
						strokeWidth={visual.round * 2}
						strokeLinejoin="round"
					/>
				);
			})}
			{visual.lines.map((line, index) => (
				<line
					key={`line-${index}`}
					x1={line.from[0]}
					y1={line.from[1]}
					x2={line.to[0]}
					y2={line.to[1]}
					className="stroke-text/50"
					strokeWidth={visual.round * 1.5}
					strokeLinecap="round"
				/>
			))}
		</svg>
	);
}
