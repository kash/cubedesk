import {Recap} from '@/db/solves/stats/recap';
import dayjs from 'dayjs';
import React from 'react';

interface Props {
	recap: Recap;
}

export default function RecapMonths({recap}: Props) {
	const peak = Math.max(1, ...recap.months);
	const peakMonth = recap.months.indexOf(peak);
	const activeMonths = recap.months.filter((count) => count > 0).length;

	return (
		<figure className="stats-activity recap-months">
			<figcaption>
				<span>
					<strong>{activeMonths}</strong> active {activeMonths === 1 ? 'month' : 'months'}
				</span>
				{peakMonth > -1 && (
					<span>
						<strong>{dayjs().month(peakMonth).format('MMMM')}</strong> was your busiest
					</span>
				)}
			</figcaption>
			<ol className="recap-months-plot">
				{recap.months.map((count, month) => {
					const name = dayjs().month(month);
					return (
						<li
							key={month}
							title={`${name.format('MMMM')}: ${count.toLocaleString()} ${count === 1 ? 'solve' : 'solves'}`}
						>
							<span className="recap-months-count">
								{count ? count.toLocaleString() : ''}
							</span>
							<span className="recap-months-track">
								<span
									className="recap-months-bar"
									style={{height: `${(count / peak) * 100}%`}}
								/>
							</span>
							<span className="recap-months-label">{name.format('MMM')}</span>
						</li>
					);
				})}
			</ol>
		</figure>
	);
}
