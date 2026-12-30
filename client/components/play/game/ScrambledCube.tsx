import {COLOR_MAP} from '@/components/modules/scramble/ScrambleVisual';
import {cn} from '@/util/cn';
import {layoutCube} from '@/util/scramble/visual/cube';
import React from 'react';
import './scrambled-cube.css';

export default React.memo(function ScrambledCube({
	scramble,
	size = 3,
	className,
}: {
	scramble: string;
	size?: number;
	className: string;
}) {
	const faces = layoutCube(scramble, size);
	if (!faces?.U || !faces.R) return null;

	function face(stickers: string[], side: string) {
		return (
			<span
				className={cn('scramble-face', side)}
				style={{gridTemplateColumns: `repeat(${size}, 1fr)`}}
			>
				{stickers.map((color, index) => (
					<span key={index} style={{backgroundColor: COLOR_MAP[color]}} />
				))}
			</span>
		);
	}

	return (
		<span aria-hidden className={cn('scrambled-cube', className)}>
			<span className="scramble-body">
				{face(faces.U, 'scramble-top')}
				{face(faces.F, 'scramble-front')}
				{face(faces.R, 'scramble-right')}
			</span>
		</span>
	);
});
