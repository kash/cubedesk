import React, {useId} from 'react';
import WelcomeCube from './WelcomeCube';

export function KeyboardIcon() {
	const keys = useId();
	const frame = useId();
	return (
		<svg viewBox="0 0 128 80" fill="none">
			<defs>
				<linearGradient id={keys} x2="0" y2="1">
					<stop stopColor="#fff" />
					<stop offset="1" stopColor="#a5b1c4" />
				</linearGradient>
				<linearGradient id={frame} x2=".3" y2="1">
					<stop stopColor="#a9b3c8" />
					<stop offset="1" stopColor="#464c5d" />
				</linearGradient>
			</defs>
			<g transform="rotate(-9 64 40)">
				<rect x="7" y="22" width="114" height="46" rx="7" fill="#272c39" stroke="#737d92" />
				<rect
					x="7"
					y="17"
					width="114"
					height="46"
					rx="7"
					fill={`url(#${frame})`}
					stroke="#d4dae6"
				/>
				<rect x="11" y="21" width="106" height="38" rx="4" fill="#171b25" />
				<rect x="13" y="23" width="102" height="34" rx="2" fill={`url(#${keys})`} />
				<path
					d="M12 31h104M12 40h104M12 49h104M22 22v9m10 0v-9m10 0v9m10 0v-9m10 0v9m10 0v-9m10 0v9m10 0v-9m10 0v9M26 31v9m10 0v-9m10 0v9m10 0v-9m10 0v9m10 0v-9m10 0v9m10 0v-9m10 0v9M29 40v9m10 0v-9m10 0v9m10 0v-9m10 0v9m10 0v-9m10 0v9m10 0v-9M23 49v9m11 0v-9m11 0v9m38 0v-9m11 0v9m11 0v-9"
					stroke="#171b25"
					strokeWidth="2"
				/>
				<rect x="46" y="50" width="36" height="7" rx="1.5" fill="#fff" />
			</g>
		</svg>
	);
}

function Wireless() {
	return (
		<path
			d="M0 0a8 8 0 0 1 8 8M0-6A14 14 0 0 1 14 8M0-12A20 20 0 0 1 20 8"
			stroke="#d8e2fd"
			strokeWidth="2.8"
			strokeLinecap="round"
		/>
	);
}

export function SmartCubeIcon() {
	return (
		<div className="relative flex h-full items-center justify-center">
			<WelcomeCube size={3} />
			<svg className="absolute inset-0" viewBox="0 0 128 80" fill="none">
				<g transform="translate(92 17)">
					<Wireless />
				</g>
			</svg>
		</div>
	);
}

function Readout() {
	return (
		<g>
			<rect x="47" y="39" width="34" height="17" rx="4" fill="#0d111b" stroke="#81899c" />
			<path
				d="M53 44h4v7h-4zM63 44h4v7h-4zM71 44h4v7h-4z"
				stroke="#e6f3ff"
				strokeWidth="1.6"
				strokeLinejoin="round"
			/>
			<circle cx="60" cy="51" r="1" fill="#e6f3ff" />
		</g>
	);
}

export function StackMatIcon() {
	const finish = useId();
	const body = useId();
	const pad = useId();
	return (
		<svg viewBox="0 0 128 80" fill="none">
			<defs>
				<linearGradient id={finish} x2=".1" y2="1">
					<stop stopColor="#8995aa" />
					<stop offset=".5" stopColor="#485065" />
					<stop offset="1" stopColor="#242a37" />
				</linearGradient>
				<path
					id={body}
					d="M5 39Q6 27 17 27H35Q43 27 49 32H79Q85 27 93 27H111Q122 27 123 39L126 55Q127 65 117 65H93Q85 65 79 60H49Q43 65 35 65H11Q1 65 2 55Z"
				/>
				<g id={pad}>
					<path
						d="M10 40Q11 32 18 32H34Q41 32 41 39V53Q41 60 34 60H13Q6 60 8 52Z"
						fill="#141925"
						stroke="#a5aec1"
					/>
					<path
						d="M18 47v-7q1.4-3 3 0v5-8q1.5-3 3 0v8-9q1.5-3 3 0v9-7q1.5-3 3 0v12q-1 6-7 6-4 0-7-6l-2-4q1-2 4 1Z"
						fill="#d2d9e7"
						transform="rotate(-12 23 46)"
					/>
				</g>
			</defs>
			<path d="M61 34V21Q61 10 49 10H29" stroke="#a8b3c9" strokeWidth="3" />
			<rect x="26" y="6" width="13" height="8" rx="2" fill="#545f75" stroke="#c6cddb" />
			<path d="M25 10H14" stroke="#e0e6f1" strokeWidth="3" strokeLinecap="round" />
			<use href={`#${body}`} y="4" fill="#151921" stroke="#545c70" />
			<use href={`#${body}`} fill={`url(#${finish})`} stroke="#bcc6d8" />
			<use href={`#${pad}`} />
			<use href={`#${pad}`} transform="translate(128 0) scale(-1 1)" />
			<Readout />
		</svg>
	);
}

export function SmartTimerIcon() {
	const silver = useId();
	return (
		<svg viewBox="0 0 128 80" fill="none">
			<defs>
				<linearGradient id={silver} x2=".15" y2="1">
					<stop stopColor="white" />
					<stop offset=".48" stopColor="#c8d0de" />
					<stop offset="1" stopColor="#808ba0" />
				</linearGradient>
			</defs>
			<g transform="translate(90 16)">
				<Wireless />
			</g>
			<rect x="2" y="31" width="124" height="41" rx="20.5" fill="#444b5e" stroke="#8089a2" />
			<rect
				x="2"
				y="27"
				width="124"
				height="41"
				rx="20.5"
				fill={`url(#${silver})`}
				stroke="#f5f7ff"
			/>
			{[24, 104].map((x) => (
				<g key={x}>
					<circle
						cx={x}
						cy="47"
						r="16"
						fill="#212533"
						stroke="#f9faff"
						strokeWidth="1.6"
					/>
					<circle cx={x} cy="47" r="12" fill="#333a4b" stroke="#818ca2" />
					<circle cx={x} cy="47" r="9" stroke="#50586b" strokeWidth="1.6" />
				</g>
			))}
			<Readout />
			<circle cx="64" cy="34" r="1.8" fill="#556380" />
		</svg>
	);
}
