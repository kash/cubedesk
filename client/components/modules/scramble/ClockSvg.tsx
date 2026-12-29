import {ClockFace, ClockVisual} from '@/util/scramble/visual/clock';
import React from 'react';

interface Props extends React.SVGProps<SVGSVGElement> {
	visual: ClockVisual;
	frontFace?: boolean;
}

function describeFace(name: string, face: ClockFace) {
	const hours = face.dials.map((hour) => hour || 12).join(', ');
	const pins = face.pins.map((raised) => (raised ? 'up' : 'down')).join(', ');
	return `${name} dials by row: ${hours}. Pins by row: ${pins}.`;
}

function Face({face, back = false}: {face: ClockFace; back?: boolean}) {
	const dial = back ? '#e2f3ff' : '#153561';
	const hand = back ? '#102c53' : '#ffffff';

	return (
		<g>
			<rect width="160" height="160" rx="32" fill={back ? '#3064ac' : '#79c8ff'} />
			{face.dials.map((hour, index) => (
				<g
					key={index}
					transform={`translate(${30 + (index % 3) * 50} ${30 + Math.floor(index / 3) * 50})`}
				>
					<circle r="22" fill={dial} />
					<circle
						r="18"
						fill="none"
						stroke={hand}
						strokeOpacity="0.65"
						strokeWidth="2.4"
						strokeDasharray="0.2 0.8"
						strokeDashoffset="0.1"
						pathLength="12"
					/>
					<path d="M-1.6 -20h3.2v4h-3.2z" fill={hand} />
					<path
						d="M0 -16 L3.4 -1 A3.6 3.6 0 1 1 -3.4 -1 Z"
						fill={hand}
						transform={`rotate(${hour * 30})`}
					/>
				</g>
			))}
			{face.pins.map((raised, index) => (
				<g
					key={index}
					transform={`translate(${55 + (index % 2) * 50} ${55 + Math.floor(index / 2) * 50})`}
				>
					<circle r="8" fill="#0a1d38" />
					{raised ? (
						<circle cy="-2" r="7" fill="#ffdf48" stroke="#0a1d38" strokeWidth="1.5" />
					) : (
						<circle r="5" fill="#425976" />
					)}
				</g>
			))}
		</g>
	);
}

export default function ClockSvg({visual, frontFace, ...props}: Props) {
	const {front, back} = visual;
	const label = describeFace('Front', front);

	return (
		<svg
			{...props}
			viewBox={frontFace ? '0 0 160 160' : '0 0 336 184'}
			role="img"
			aria-label={frontFace ? label : `${label} ${describeFace('Back', back)}`}
		>
			<Face face={front} />
			{!frontFace && (
				<g className="fill-text font-medium" textAnchor="middle" fontSize="14">
					<text x="80" y="180">
						Front
					</text>
					<g transform="translate(176 0)">
						<Face face={back} back />
						<text x="80" y="180">
							Back
						</text>
					</g>
				</g>
			)}
		</svg>
	);
}
