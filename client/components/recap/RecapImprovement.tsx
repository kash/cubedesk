import StatSection from '@/components/stats/common/StatSection';
import {Recap} from '@/db/solves/stats/recap';
import {cn} from '@/util/cn';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {getTimeString} from '@/util/time';
import {ArrowRight} from 'phosphor-react';
import React from 'react';

const MAX_EVENTS = 6;

interface Props {
	recap: Recap;
}

export default function RecapImprovement({recap}: Props) {
	const events = recap.events
		.filter((event) => event.startAvg !== null && event.endAvg !== null)
		.slice(0, MAX_EVENTS);

	if (!events.length) {
		return null;
	}

	return (
		<StatSection
			title="Your progress"
			description="The average of your first solves of the year against your most recent ones"
		>
			<div className="recap-progress">
				{events.map((event) => {
					const startAvg = event.startAvg ?? 0;
					const endAvg = event.endAvg ?? 0;
					const change = ((endAvg - startAvg) / startAvg) * 100;
					const faster = change < 0;
					const flat = Math.abs(change) < 0.05;

					return (
						<div key={event.eventType} className="stats-card recap-progress-card">
							<div className="recap-progress-heading">
								<h3>
									{getEventTypeInfoById(event.eventType)?.name ?? event.eventType}
								</h3>
								<span
									className={cn('recap-progress-change', {
										'recap-progress-faster': faster && !flat,
									})}
								>
									{flat
										? 'No change'
										: `${Math.abs(change).toFixed(1)}% ${faster ? 'faster' : 'slower'}`}
								</span>
							</div>
							<p className="recap-progress-times">
								<span>{getTimeString(startAvg)}</span>
								<ArrowRight weight="bold" aria-label="to" />
								<strong>{getTimeString(endAvg)}</strong>
							</p>
							<p className="recap-progress-note">
								First {event.sampleSize} vs. last {event.sampleSize} solves
								{event.pbCount > 0 &&
									` · ${event.pbCount} single ${event.pbCount === 1 ? 'PB' : 'PBs'}`}
							</p>
						</div>
					);
				})}
			</div>
		</StatSection>
	);
}
