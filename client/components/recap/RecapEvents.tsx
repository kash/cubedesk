import {Recap} from '@/db/solves/stats/recap';
import {getEventTypeInfoById} from '@/util/cubes/util';
import React from 'react';

const COLORS = ['#83cbb6', '#91b6e8', '#e8ba7c', '#c3a0de', '#e69baf', '#87cbd5', '#acbc8d'];
const MAX_EVENTS = 6;

interface Props {
	recap: Recap;
}

export default function RecapEvents({recap}: Props) {
	const events = recap.events.slice(0, MAX_EVENTS);
	const peak = events[0]?.solveCount ?? 1;

	return (
		<ol className="recap-events">
			{events.map((event, index) => {
				const percent = (event.solveCount / recap.solveCount) * 100;
				return (
					<li key={event.eventType}>
						<div className="recap-events-row">
							<span>
								{getEventTypeInfoById(event.eventType)?.name ?? event.eventType}
							</span>
							<strong>
								{event.solveCount.toLocaleString()}{' '}
								<small>{percent < 1 ? '<1' : Math.round(percent)}%</small>
							</strong>
						</div>
						<div className="recap-events-track">
							<span
								style={{
									width: `${(event.solveCount / peak) * 100}%`,
									background: COLORS[index % COLORS.length],
								}}
							/>
						</div>
					</li>
				);
			})}
		</ol>
	);
}
