import Empty from '@/components/common/Empty';
import Face from '@/components/modules/scramble/Face';
import PuzzleSvg from '@/components/modules/scramble/PuzzleSvg';
import {getEventTypeInfoById, getScrambleTypeById} from '@/util/cubes/util';
import {layoutFto} from '@/util/scramble/visual/fto';
import {PuzzleVisual} from '@/util/scramble/visual/geometry';
import {layoutMegaminx} from '@/util/scramble/visual/megaminx';
import {layoutPyraminx} from '@/util/scramble/visual/pyraminx';
import {layoutSkewb} from '@/util/scramble/visual/skewb';
import {layoutSquare1} from '@/util/scramble/visual/square1';
import {layoutScramble} from '@/util/vendor/scramble_layout';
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
	(scramble: string, frontFace: boolean) => PuzzleVisual | null
> = {
	fto: layoutFto,
	megaminx: layoutMegaminx,
	pyraminx: layoutPyraminx,
	skewb: layoutSkewb,
	square1: layoutSquare1,
};

interface Props {
	eventType?: string;
	scramble?: string;
	width?: string;
	frontFace?: boolean;
	compact?: boolean;
}

export default function ScrambleVisual(props: Props) {
	const {eventType, scramble, frontFace, compact} = props;

	const width = props.width || '100%';

	function scrambleIsSupported(scrambleType) {
		return ['222', '333', '333bl', '444', '555', '666', '777'].indexOf(scrambleType) > -1;
	}

	const ct = getEventTypeInfoById(eventType ?? '');
	const cubeScramble = getScrambleTypeById(ct?.scramble ?? '');
	const puzzleLayout = cubeScramble ? PUZZLE_LAYOUTS[cubeScramble.id] : undefined;

	const puzzleVisual = useMemo(() => {
		if (!puzzleLayout || !scramble) {
			return null;
		}

		return puzzleLayout(scramble, !!frontFace);
	}, [puzzleLayout, scramble, frontFace]);

	const visual = useMemo(() => {
		if (!eventType || !scramble || !cubeScramble) {
			return;
		}

		if (!scrambleIsSupported(cubeScramble.id)) {
			return;
		}

		return layoutScramble(scramble, cubeScramble.size);
	}, [eventType, scramble, cubeScramble]);

	const cubeSize = cubeScramble?.size;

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

	const supported = scrambleIsSupported(cubeScramble?.id);
	if (!supported) {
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
}
