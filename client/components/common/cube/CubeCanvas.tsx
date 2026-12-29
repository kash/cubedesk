import React, {useRef} from 'react';

interface Props extends React.ComponentProps<'canvas'> {
	onRotate: (dx: number, dy: number) => void;
}

export default function CubeCanvas({onRotate, ...props}: Props) {
	const drag = useRef<{x: number; y: number} | null>(null);

	return (
		<canvas
			{...props}
			onPointerDown={(event) => {
				if (!event.isPrimary) return;
				drag.current = {x: event.clientX, y: event.clientY};
				event.currentTarget.setPointerCapture(event.pointerId);
			}}
			onPointerMove={(event) => {
				if (!drag.current || !event.isPrimary) return;
				onRotate(event.clientX - drag.current.x, event.clientY - drag.current.y);
				drag.current = {x: event.clientX, y: event.clientY};
			}}
			onLostPointerCapture={() => {
				drag.current = null;
			}}
		/>
	);
}
