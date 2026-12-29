import Empty from '@/components/common/Empty';
import Face from '@/components/modules/scramble/Face';
import PuzzleSvg, {PuzzleSvgVisual} from '@/components/modules/scramble/PuzzleSvg';
import {getEventTypeInfoById, getScrambleTypeById} from '@/util/cubes/util';
import {layoutClock} from '@/util/scramble/visual/clock';
import {layoutCube} from '@/util/scramble/visual/cube';
import {layoutFto} from '@/util/scramble/visual/fto';
import {layoutMegaminx} from '@/util/scramble/visual/megaminx';
import {layoutPyraminx} from '@/util/scramble/visual/pyraminx';
import {layoutSkewb} from '@/util/scramble/visual/skewb';
import {layoutSquare1} from '@/util/scramble/visual/square1';
import React, {useMemo} from 'react';

export const COLOR_MAP = {
	O: '#FF9826',
	G: '#43FF43',
	R: '#FF4343',
	B: '#246BFD',
	Y: '#FFFF49',
	W: '#FFFFFF',
	P: '#B14CFF',
	S: '#9AA0A8',
	D: '#3F464F',
	darkGreen: '#00965A',
	lime: '#ABF542',
	cream: '#FFDBA0',
	pink: '#FF83C6',
	sky: '#60D5FF',
};

const PUZZLE_LAYOUTS: Record<
	string,
	(scramble: string, frontFace: boolean) => PuzzleSvgVisual | null
> = {
	clock: layoutClock,
	fto: layoutFto,
	minx: layoutMegaminx,
	pyram: layoutPyraminx,
	skewb: layoutSkewb,
	sq1: layoutSquare1,
};

interface Props {
	eventType?: string;
	scramble?: string;
	width?: string;
	frontFace?: boolean;
	compact?: boolean;
}

export default function ScrambleVisual({eventType, ...props}: Props) {
	const event = getEventTypeInfoById(eventType ?? '');
	return <Preview {...props} scrambleType={event?.scramble ?? ''} />;
}

const Preview = React.memo(function Preview(
	props: Omit<Props, 'eventType'> & {scrambleType: string},
) {
	const {scrambleType, scramble, frontFace, compact} = props;

	const width = props.width || '100%';

	const cubeScramble = getScrambleTypeById(scrambleType);
	const puzzleLayout = cubeScramble ? PUZZLE_LAYOUTS[cubeScramble.id] : undefined;

	const puzzleVisual = useMemo(() => {
		if (!puzzleLayout || !scramble) {
			return null;
		}

		return puzzleLayout(scramble, !!frontFace);
	}, [puzzleLayout, scramble, frontFace]);

	const cubeSize = cubeScramble?.size;
	const visual = useMemo(
		() => (cubeSize && scramble ? layoutCube(scramble, cubeSize, frontFace) : null),
		[cubeSize, scramble, frontFace],
	);

	if (puzzleLayout) {
		if (!puzzleVisual) {
			return <Empty text="No scramble yet" centered compact={compact} />;
		}

		return (
			<div className="flex h-full w-full items-center justify-center">
				<PuzzleSvg visual={puzzleVisual} width={props.width} frontFace={frontFace} />
			</div>
		);
	}

	if (!cubeSize) {
		return <Empty text="No scramble visual available" centered compact={compact} />;
	}

	if (!visual) {
		return <Empty text="No scramble yet" centered compact={compact} />;
	}

	if (frontFace) {
		return (
			<div className="flex h-full w-full items-center justify-center">
				<Face width={width} key={`6-${cubeSize}`} size={cubeSize} data={visual.F} />
			</div>
		);
	}

	return (
		<div className="flex h-full w-full items-center justify-center">
			<div
				className="grid aspect-[4/3] w-full max-w-[320px] grid-cols-4 grid-rows-3 gap-[3%]"
				key={`body-${cubeSize}`}
			>
				<Face width={width} key={`1-${cubeSize}`} />
				<Face width={width} key={`2-${cubeSize}`} size={cubeSize} data={visual.U} />
				<Face width={width} key={`3-${cubeSize}`} />
				<Face width={width} key={`4-${cubeSize}`} />
				<Face width={width} key={`5-${cubeSize}`} size={cubeSize} data={visual.L} />
				<Face width={width} key={`6-${cubeSize}`} size={cubeSize} data={visual.F} />
				<Face width={width} key={`7-${cubeSize}`} size={cubeSize} data={visual.R} />
				<Face width={width} key={`8-${cubeSize}`} size={cubeSize} data={visual.B} />
				<Face width={width} key={`9-${cubeSize}`} />
				<Face width={width} key={`10-${cubeSize}`} size={cubeSize} data={visual.D} />
				<Face width={width} key={`11-${cubeSize}`} />
				<Face width={width} key={`12-${cubeSize}`} />
			</div>
		</div>
	);
});
