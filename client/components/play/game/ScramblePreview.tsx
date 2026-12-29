import ScrambleVisual from '@/components/modules/scramble/ScrambleVisual';
import ScrambledCube from '@/components/play/game/ScrambledCube';
import {useTimerContext} from '@/components/timer/Timer';
import {Dialog, DialogContent, DialogTitle, DialogTrigger} from '@/components/ui/dialog';
import {cn} from '@/util/cn';
import {useSettings} from '@/util/hooks/useSettings';
import React, {CSSProperties} from 'react';

export default function ScramblePreview({
	className,
	style,
}: {
	className: string;
	style?: CSSProperties;
}) {
	const {scramble, timeStartedAt, inInspection, smartCubeNeedsSolve} = useTimerContext();
	const timerType = useSettings('timer_type');
	const preview = scramble?.trim();
	if (!preview || (timerType === 'smart' && smartCubeNeedsSolve)) return null;

	return (
		<Dialog>
			<DialogTrigger asChild>
				<button
					type="button"
					aria-label="Show scramble diagram"
					title="Show scramble diagram"
					disabled={!!timeStartedAt || inInspection}
					className={cn(
						'scramble-preview focus-visible:outline-primary rounded-xl focus-visible:outline-2 disabled:pointer-events-none',
						className,
					)}
					style={style}
				>
					<ScrambledCube key={preview} scramble={preview} className="size-full" />
				</button>
			</DialogTrigger>
			<DialogContent width={410}>
				<DialogTitle className="mb-5">Scramble</DialogTitle>
				<ScrambleVisual eventType="333" scramble={preview} />
				<p className="mt-5 text-center font-mono text-base">{preview}</p>
			</DialogContent>
		</Dialog>
	);
}
