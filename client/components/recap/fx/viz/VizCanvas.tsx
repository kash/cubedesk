import {cn} from '@/util/cn';
import React from 'react';
import {useVizCanvas, VizDraw} from './useVizCanvas';

interface VizCanvasProps {
	draw: VizDraw;
	label: string;
	className?: string;
	children?: React.ReactNode;
}

export default function VizCanvas({draw, label, className, children}: VizCanvasProps) {
	const {wrapRef, canvasRef} = useVizCanvas(draw);
	return (
		<div ref={wrapRef} className={cn('recap-viz', className)} role="img" aria-label={label}>
			<canvas ref={canvasRef} className="recap-viz-canvas" aria-hidden="true" />
			{children}
		</div>
	);
}
