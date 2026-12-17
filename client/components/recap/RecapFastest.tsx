import ScrambleVisual, {hasScrambleVisual} from '@/components/modules/scramble/ScrambleVisual';
import SolveInfo from '@/components/solve-info/SolveInfo';
import StatSection from '@/components/stats/common/StatSection';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {Recap} from '@/db/solves/stats/recap';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {getTimeString} from '@/util/time';
import dayjs from 'dayjs';
import React, {useState} from 'react';

const MAX_EVENTS = 6;

interface Props {
	recap: Recap;
}

export default function RecapFastest({recap}: Props) {
	const [solveId, setSolveId] = useState<string | null>(null);
	const events = recap.events.filter((event) => event.best).slice(0, MAX_EVENTS);

	if (!events.length) {
		return null;
	}

	return (
		<StatSection
			title="Fastest solves"
			description={`Your best single in each event in ${recap.year}`}
		>
			<div className="recap-fastest">
				{events.map((event) => {
					const solve = event.best;
					if (!solve) {
						return null;
					}

					return (
						<Button
							key={event.eventType}
							variant="ghost"
							className="stats-card recap-fastest-card h-auto justify-between gap-4 rounded-2xl p-4.5 font-normal whitespace-normal"
							onClick={() => setSolveId(solve.id)}
						>
							<span className="recap-fastest-text">
								<span>
									{getEventTypeInfoById(event.eventType)?.name ?? event.eventType}
								</span>
								<strong>{getTimeString(solve.time)}</strong>
								<small>{dayjs(solve.started_at).format('MMM D')}</small>
							</span>
							{hasScrambleVisual(solve.event_type) && (
								<span className="stats-pb-preview">
									<ScrambleVisual
										width="52px"
										frontFace
										scramble={solve.scramble}
										eventType={solve.event_type}
									/>
								</span>
							)}
						</Button>
					);
				})}
			</div>
			<Dialog
				open={solveId !== null}
				onOpenChange={(open) => {
					if (!open) {
						setSolveId(null);
					}
				}}
			>
				{solveId && (
					<DialogContent>
						<DialogTitle className="sr-only">Solve details</DialogTitle>
						<SolveInfo solveId={solveId} onComplete={() => setSolveId(null)} />
					</DialogContent>
				)}
			</Dialog>
		</StatSection>
	);
}
