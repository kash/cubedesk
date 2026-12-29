import ScramblePreview from '@/components/play/game/ScramblePreview';
import {BLITZ_DURATION_MS, BlitzSolve, blitzTimeMs} from '@/shared/blitz';
import React, {useId} from 'react';

const SWEEP = 300;

export default function BlitzDial({left, solves}: {left: number; solves: BlitzSolve[]}) {
	const id = useId();
	const spent = SWEEP * (1 - left / BLITZ_DURATION_MS);
	let elapsed = 0;

	return (
		<div className="blitz-dial">
			<svg
				aria-hidden
				viewBox="-128 -128 256 256"
				className="size-full overflow-visible"
				fill="none"
			>
				<defs>
					<linearGradient id={id + 'charge'} x1="0" y1="1" x2="1" y2="0">
						<stop stopColor="var(--bolt)" />
						<stop offset=".45" stopColor="var(--voltage)" />
						<stop offset=".75" stopColor="var(--spark)" />
						<stop offset="1" stopColor="var(--bolt)" />
					</linearGradient>
					<linearGradient id={id + 'trail'}>
						<stop stopColor="var(--spark)" />
						<stop offset=".44" stopColor="var(--voltage)" />
						<stop offset="1" stopColor="var(--bolt)" stopOpacity="0" />
					</linearGradient>
					<path id={id + 'arc'} d="M-53 91.8 A106 106 0 1 1 53 91.8" pathLength={SWEEP} />
					<mask id={id + 'cells'}>
						<use
							href={'#' + id + 'arc'}
							stroke="white"
							strokeWidth="13"
							strokeDasharray="4 1"
						/>
					</mask>
				</defs>
				{[-1, 1].map((side) => (
					<g key={side} transform={'scale(' + side + ' 1)'}>
						<g className="blitz-trail" fill={'url(#' + id + 'trail)'}>
							<path d="M119 -15 164 -39 150 -17 218 -44 134 -1 147 -24 120 -6Z" />
							<path d="M121 7 157 1 151 11 206 9 141 18 148 8 121 12Z" />
							<path
								d="M115 28 181 36 124 34Z M113 -39 175 -68 119 -38Z M145 45 209 60 139 48Z"
								opacity=".65"
							/>
							<path d="M136 -57 149 -70 144 -59Z M169 -5 183 -12 182 -7Z M126 47 139 55 136 48Z M150 25 167 26 156 29Z" />
						</g>
					</g>
				))}
				<use
					href={'#' + id + 'arc'}
					stroke="currentColor"
					strokeOpacity=".35"
					strokeWidth="5"
					strokeDasharray=".7 4.3"
					transform="scale(1.13)"
				/>
				<use
					href={'#' + id + 'arc'}
					stroke="currentColor"
					strokeOpacity=".5"
					strokeWidth="1"
					transform="scale(.88)"
				/>
				<g mask={'url(#' + id + 'cells)'} strokeWidth="15">
					<use href={'#' + id + 'arc'} stroke="currentColor" strokeOpacity=".2" />
					<use
						href={'#' + id + 'arc'}
						stroke={'url(#' + id + 'charge)'}
						strokeDasharray={SWEEP}
						strokeDashoffset={-spent}
					/>
				</g>
				{solves.map((solve) => {
					elapsed += blitzTimeMs(solve);
					return (
						<path
							key={solve.startedAt}
							transform={`rotate(${SWEEP * (elapsed / BLITZ_DURATION_MS - 0.5)})`}
							d="M0 -116 5 -106 0 -96 -5 -106Z"
							fill={solve.penalty === 'DNF' ? '#fb7185' : 'var(--spark)'}
						/>
					);
				})}
				<path
					transform={`rotate(${spent - SWEEP / 2})`}
					d="M-5 -126 0 -114 5 -126Z"
					fill="var(--spark)"
				/>
				<g className="blitz-bolt" key={solves.length}>
					<path d="M10 78 -18 106H-2L-10 128 18 98H3Z" fill="var(--bolt)" />
					<path d="M10 78 -18 106H-2L-10 128 9 101H-6Z" fill="var(--spark)" />
				</g>
			</svg>
			<ScramblePreview className="blitz-cube" />
		</div>
	);
}
