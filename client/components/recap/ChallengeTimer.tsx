import {HandPalm} from 'phosphor-react';
import React, {useEffect, useId, useState} from 'react';

const DIGITS = [
	'abcdef',
	'bc',
	'abdeg',
	'abcdg',
	'bcfg',
	'acdfg',
	'acdefg',
	'abc',
	'abcdefg',
	'abcdfg',
];
const SEGMENTS = {
	a: 'M3 2L7 0H37L41 2L35 8H9Z',
	b: 'M42 4L44 7V35L40 39L36 35V10Z',
	c: 'M40 41L44 45V73L42 76L36 70V45Z',
	d: 'M3 78L9 72H35L41 78L37 80H7Z',
	e: 'M0 45L4 41L8 45V70L2 76L0 73Z',
	f: 'M0 7L2 4L8 10V35L4 39L0 35Z',
	g: 'M5 40L9 36H35L39 40L35 44H9Z',
};

function Display({start, result}: {start: number | null; result: number | null}) {
	const [elapsed, setElapsed] = useState(0);
	useEffect(() => {
		if (start === null) return;
		let frame: number;
		const tick = (now: number) => {
			setElapsed(Math.max(0, Math.floor((now - start) / 10)));
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [start]);

	const digits = String(Math.min(9999, result ?? elapsed))
		.padStart(3, '0')
		.padStart(4);
	return (
		<g fill="#19251d" transform="translate(298 68) skewX(-4)">
			{[0, 52, 120, 172].map((x, i) => (
				<g key={x} transform={`translate(${x} 0)`}>
					{Object.entries(SEGMENTS).map(([segment, path]) => (
						<path
							key={segment}
							d={path}
							opacity={DIGITS[parseInt(digits[i])]?.includes(segment) ? 1 : 0.055}
						/>
					))}
				</g>
			))}
			<rect x="102" y="71" width="10" height="9" rx="2" />
		</g>
	);
}

interface Props {
	ready: boolean;
	start: number | null;
	result: number | null;
}

export default function ChallengeTimer({start, result, ready}: Props) {
	const id = useId();
	return (
		<svg viewBox="0 0 800 228" aria-hidden="true">
			<defs>
				<linearGradient id={id + 'shell'} x2="0" y2="1">
					<stop stopColor="#fffef7" />
					<stop offset=".6" stopColor="#ece9df" />
					<stop offset="1" stopColor="#c8c4bb" />
				</linearGradient>
				<linearGradient id={id + 'rubber'} x2=".18" y2="1">
					<stop stopColor="#ff955c" />
					<stop offset="1" stopColor="#fa5322" />
				</linearGradient>
				<linearGradient id={id + 'screen'} x2="0" y2="1">
					<stop stopColor="#84907b" />
					<stop offset=".12" stopColor="#b5c2a5" />
					<stop offset="1" stopColor="#d3dec4" />
				</linearGradient>
				<pattern id={id + 'dots'} width="6" height="6" patternUnits="userSpaceOnUse">
					<circle cx="3" cy="3.8" r="1.2" fill="#fff" opacity=".25" />
					<circle cx="3" cy="3" r="1.2" fill="#922606" opacity=".4" />
				</pattern>
				<path
					id={id + 'body'}
					d="M76 21 Q87 19 105 21 L199 34 C243 40 243 6 294 6 H506 C557 6 557 40 601 34 L695 21 Q713 19 724 21 C765 26 787 62 790 114 L792 156 Q794 211 732 211 H623 C557 211 556 187 511 187 H289 C244 187 243 211 177 211 H68 Q6 211 8 156 L10 114 C13 62 35 26 76 21Z"
				/>
				<path
					id={id + 'pad'}
					d="M89 37 C50 37 31 64 28 114 L26 156 Q25 191 67 191 H179 C210 191 237 180 234 156 L224 81 Q221 54 198 51Z"
				/>
			</defs>
			<use href={`#${id}body`} y="13" fill="#111" stroke="#080808" strokeWidth="5" />
			<use href={`#${id}body`} y="9" fill="#85817a" />
			<use href={`#${id}body`} fill={`url(#${id}shell)`} stroke="#fffdf5" strokeWidth="2" />
			{['', 'translate(800 0) scale(-1 1)'].map((transform) => (
				<g key={transform} transform={transform}>
					<use href={`#${id}pad`} stroke="#b7b1a7" strokeWidth="6" fill="#932f0b" />
					<use
						href={`#${id}pad`}
						y="-4"
						fill={`url(#${id}rubber)`}
						stroke="#ffab74"
						strokeWidth="2"
					/>
					<use href={`#${id}pad`} y="-4" fill={`url(#${id}dots)`} />
					<g transform="translate(77 59) rotate(9 48 48)">
						<HandPalm size={100} weight="fill" color="#fff8e5" />
					</g>
					<path
						d="M244 65l11 85M238 72l10 75M232 79l9 64"
						stroke="#a7a299"
						strokeWidth="3"
						strokeLinecap="round"
					/>
				</g>
			))}
			<rect x="262" y="17" width="276" height="160" rx="26" fill="#84817c" />
			<rect
				x="262"
				y="20"
				width="276"
				height="158"
				rx="26"
				fill="#30302f"
				stroke="#131313"
				strokeWidth="3"
			/>
			<text
				x="400"
				y="46"
				textAnchor="middle"
				fontWeight="700"
				fontSize="19"
				letterSpacing="-.8"
				fill="#faf6ec"
			>
				CubeDesk
			</text>
			<circle cx="291" cy="40" r="7" fill="#171717" />
			<circle cx="291" cy="40" r="5" fill={ready || start !== null ? '#70ef9e' : '#ff7145'} />
			<path
				d="M493 36h16m-16 5h16m-16 5h16"
				stroke="#161616"
				strokeWidth="3"
				strokeLinecap="round"
			/>
			<rect
				x="275"
				y="54"
				width="250"
				height="108"
				rx="14"
				stroke="#161616"
				strokeWidth="5"
				fill={`url(#${id}screen)`}
			/>
			<Display key={start} start={start} result={ready ? 0 : result} />
		</svg>
	);
}
