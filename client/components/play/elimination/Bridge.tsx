import {MatchConst} from '@/client/shared/match/consts';
import ScramblePreview from '@/components/play/game/ScramblePreview';
import {useTimerContext} from '@/components/timer/Timer';
import {cn} from '@/util/cn';
import {useSettings} from '@/util/hooks/useSettings';
import React, {useId} from 'react';

export default function Bridge({target}: {target: number}) {
	const {timeStartedAt} = useTimerContext();
	const hideTime = useSettings('hide_time_when_solving');
	const running = !!timeStartedAt && !hideTime;

	return (
		<div className={cn('elimination-bridge', {'is-running': running})}>
			<Ice target={target} />
			<ScramblePreview className="elimination-cube" style={{animationDelay: target + 's'}} />
		</div>
	);
}

const PAIRS = 15;

const Ice = React.memo(function Ice({target}: {target: number}) {
	const id = useId();
	const fraction = target / MatchConst.ELIMINATION_START_TIME_SECONDS;
	const pairs = Math.max(1, Math.round(PAIRS * fraction));
	const step = target / (pairs + 1);
	const scale = ((PAIRS * 2 + 1) * fraction) / (pairs * 2 + 1);

	return (
		<svg
			aria-hidden
			viewBox="-500 0 1000 162"
			className="block w-full overflow-visible"
			style={{animationDuration: target + 's', transform: 'scaleX(' + scale + ')'}}
		>
			<defs>
				<linearGradient id={id + 'top'} x2="0" y2="1">
					<stop stopColor="#1674ed" />
					<stop offset="1" stopColor="#82ddff" />
				</linearGradient>
				<linearGradient id={id + 'front'} x2="0" y2="1">
					<stop stopColor="#339ffc" />
					<stop offset="0.22" stopColor="#1675e4" />
					<stop offset="1" stopColor="#103386" />
				</linearGradient>
				<linearGradient id={id + 'base'} x2="0" y2="1">
					<stop stopColor="#12338a" />
					<stop offset="1" stopColor="#0a3379" stopOpacity="0" />
				</linearGradient>
				<radialGradient id={id + 'pool'}>
					<stop stopColor="#3284ff" stopOpacity=".6" />
					<stop offset="1" stopColor="#1467ff" stopOpacity="0" />
				</radialGradient>
			</defs>
			<ellipse cy="35" rx="480" ry="130" fill={'url(#' + id + 'pool)'} opacity=".45" />
			{Array.from({length: pairs * 2 + 1}, (_, i) => {
				const column = i - pairs;
				const distance = Math.abs(column);
				const x = column * 28;
				const depth = 28 + ((distance * 13 + 7) % 19);
				const delay = (pairs - distance + 1) * step;
				const offset = -x * 0.12;
				return (
					<g key={column} className="ice-column" style={{animationDelay: delay + 's'}}>
						<g transform={'translate(' + x + ' 0)'} opacity={1 - distance * 0.025}>
							<path
								fill={'url(#' + id + 'base)'}
								d={'M-12 72h24v' + depth + 'h-24z'}
							/>
							<path
								d={`M-13 47 L${offset - 11.5} 10 h23 L13 47Z`}
								fill={'url(#' + id + 'top)'}
								stroke="#72caff"
								strokeLinejoin="round"
							/>
							{[1, 2].map((row) => (
								<path
									key={row}
									d={`M${(offset * row) / 3 - 12} ${47 - row * 12.3}h24`}
									stroke="#084baf"
									strokeWidth="1.6"
								/>
							))}
							<rect
								x="-13"
								y="48"
								width="26"
								height="25"
								rx="2"
								fill={'url(#' + id + 'front)'}
							/>
							<path d="M-12 48h24" stroke="#acfbff" strokeWidth="2" />
							<path d="M-11 49v17" stroke="white" opacity=".24" />
						</g>
					</g>
				);
			})}
			{[-1, 1].map((side) => (
				<g
					key={side}
					transform={`scale(${side} 1) translate(${(pairs + 1) * 28} 0)`}
					className="ice-chips"
				>
					{[
						[0, 64, 21],
						[28, 91, 12],
						[5, 116, 7],
						[-46, 126, 9],
						[47, 56, 5],
						[-18, 86, 4],
					].map(([x, y, size]) => (
						<g
							key={x}
							transform={`translate(${x} ${y}) rotate(${x + 19}) scale(${size / 20})`}
						>
							<path d="M-10 0 0-5 10 0 0 6Z" fill="#7dcaff" />
							<path d="M-10 0 0 6V18L-10 12Z" fill="#2478eb" />
							<path d="M10 0 0 6V18L10 12Z" fill="#1443ac" />
						</g>
					))}
				</g>
			))}
		</svg>
	);
});
