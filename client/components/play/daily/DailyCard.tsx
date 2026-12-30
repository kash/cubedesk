import {clock, useDaily, useRemaining} from '@/components/play/daily/useDaily';
import ScrambledCube from '@/components/play/game/ScrambledCube';
import {DAILY_PATH} from '@/components/play/helpers/links';
import {getTimeString} from '@/util/time';
import {CaretRight, Clock, Sparkle} from 'phosphor-react';
import React from 'react';
import {Link} from 'react-router-dom';

export function DailyIcon({day}: {day: number}) {
	const date = new Date(day);
	return (
		<div aria-hidden className="relative h-18 w-21 shrink-0 select-none">
			<div className="absolute top-1 left-1 flex h-15 w-14 -rotate-9 flex-col items-center rounded-xl bg-linear-to-b from-white to-slate-100 shadow-[0_4px_0_#b9c5de,0_8px_12px_#14275540]">
				<div className="w-full rounded-t-xl bg-linear-to-b from-sky-400 to-blue-600 pt-1 pb-0.5 text-center text-[10px] font-bold tracking-widest text-white uppercase">
					{date.toLocaleString('en-US', {month: 'short', timeZone: 'UTC'})}
				</div>
				<div className="pr-1 text-[27px] leading-9 font-bold tracking-tighter text-slate-800">
					{date.getUTCDate()}
				</div>
			</div>
			<Sparkle weight="fill" className="absolute top-0 right-0 size-4 text-amber-400" />
			<ScrambledCube
				scramble="y"
				className="absolute right-0 bottom-0 size-10 rotate-8 drop-shadow-md"
			/>
		</div>
	);
}

export default function DailyCard() {
	const {data, offset} = useDaily();
	const attempt = data?.attempt;
	const preparing = attempt && !attempt.started;
	const left = useRemaining((preparing ? attempt.startBy : (data?.resetsAt ?? 0)) + offset);
	let description = 'One attempt per day with a 3×3 smart cube.';
	if (attempt?.timeMs != null) {
		description =
			(attempt.submitted || !attempt.hasTurns ? 'Your result · ' : 'Review your time · ') +
			getTimeString(attempt.timeMs / 1000, 3);
	} else if (attempt?.started) {
		description = 'Attempt started';
	} else if (preparing) {
		description = left ? 'Continue your attempt' : 'Time to start expired';
	}

	return (
		<Link
			to={DAILY_PATH}
			className="border-tmo-module/15 bg-tmo-module/[0.025] group focus-visible:outline-primary flex items-center gap-4 rounded-2xl border bg-linear-to-r from-sky-500/10 to-transparent p-5 transition-colors hover:border-sky-500/50 @[34rem]/play:gap-6 @[34rem]/play:px-7"
		>
			<DailyIcon day={data?.day ?? Date.now()} />
			<div className="flex-1">
				<h2 className="text-lg font-semibold tracking-tight">Daily scramble</h2>
				<p className="text-text/65 mt-1 text-sm">{description}</p>
				{data && left > 0 && (
					<span className="text-text/60 mt-2 flex items-center gap-1.5 text-xs tabular-nums">
						<Clock weight="bold" />
						{preparing ? 'Start within' : 'Resets in'}{' '}
						{preparing ? clock(left).slice(3) : clock(left)}
					</span>
				)}
			</div>
			<CaretRight weight="bold" className="text-text/50 group-hover:text-text shrink-0" />
		</Link>
	);
}
