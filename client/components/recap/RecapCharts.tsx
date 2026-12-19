import type {Recap} from '@/types/recap';
import dayjs from 'dayjs';
import React from 'react';

export const MONTHS = Array.from({length: 12}, (_, i) => dayjs().month(i).format('MMMM'));

interface BarsProps {
	values: number[];
	labels: string[];
	label: string;
	labelStep?: number;
	showCounts?: boolean;
}

export function Bars({values, labels, label, labelStep = 1, showCounts}: BarsProps) {
	const max = Math.max(1, ...values);

	return (
		<div className="recap-bars" role="group" aria-label={label}>
			{values.map((value, i) => {
				const count = value.toLocaleString();
				const shortCount = value >= 10000 ? Math.round(value / 1000) + 'k' : count;
				const caption = `${labels[i]} · ${count} ${value === 1 ? 'solve' : 'solves'}`;
				return (
					<div
						className="recap-bar"
						key={i}
						title={caption}
						role="img"
						aria-label={caption}
					>
						<div className="recap-bar-track">
							<div
								className="recap-bar-fill"
								data-peak={value === max}
								style={{height: `${(value / max) * 100}%`}}
							>
								{showCounts && value > 0 && <span>{shortCount}</span>}
							</div>
						</div>
						<span>{i % labelStep === 0 && labels[i]}</span>
					</div>
				);
			})}
		</div>
	);
}

export function PracticeCalendar({recap}: {recap: Recap}) {
	const offset = new Date(recap.year, 0, 1).getDay();
	const peak = Math.max(1, ...recap.days);

	return (
		<figure className="recap-calendar">
			<div
				className="recap-grid"
				role="img"
				aria-label="Daily solves, brighter on busier days"
			>
				{recap.days.map((count, i) => (
					<span
						key={i}
						title={`${dayjs(new Date(recap.year, 0, i + 1)).format('MMM D')} · ${count.toLocaleString()}`}
						style={{
							gridRow: i === 0 ? offset + 1 : undefined,
							opacity: count ? 0.3 + 0.7 * Math.sqrt(count / peak) : 0.08,
						}}
					/>
				))}
			</div>
			<div className="recap-months" aria-hidden="true">
				{MONTHS.map((month) => (
					<span key={month}>{month.slice(0, 3)}</span>
				))}
			</div>
			{recap.busiestDay && (
				<figcaption>
					Busiest day · {dayjs(recap.busiestDay.date).format('MMMM D')} ·{' '}
					{recap.busiestDay.count.toLocaleString()}{' '}
					{recap.busiestDay.count === 1 ? 'solve' : 'solves'}
				</figcaption>
			)}
		</figure>
	);
}
