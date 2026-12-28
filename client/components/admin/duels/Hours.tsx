import {Panel, percent, seconds, WindowStats} from '@/components/admin/duels/Stats';
import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {cn} from '@/util/cn';
import React, {useState} from 'react';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hour = (i: number) => String(i % 24).padStart(2, '0');
const slot = (i: number) => weekdays[Math.floor(i / 24)] + ' ' + hour(i) + ':00';

export default function Hours({data, ranked}: {data: WindowStats; ranked: boolean}) {
	const [metric, setMetric] = useState('Matches');
	const [selected, setSelected] = useState<number | null>(null);
	const stats = ranked ? data.ranked : data.custom;
	const values = data.queue.hours.map((q, i) => {
		if (metric === 'Searches') return q.joins;
		if (metric === 'Start rate') return q.joins ? q.starts / q.joins : null;
		if (metric === 'Wait') return q.wait;
		return stats.hourly[i];
	});
	const peak = Math.max(...values.map((v) => v ?? 0));
	const scale = metric === 'Start rate' ? 1 : peak;
	const index = selected ?? Math.max(0, values.indexOf(peak));
	function describe(i: number) {
		const q = data.queue.hours[i];
		const gameCount = stats.hourly[i];
		return [
			slot(i) + ' UTC',
			'Matches ' + gameCount,
			...(ranked
				? [
						'Searches ' + q.joins,
						'Offers ' + q.offers,
						'Started ' + percent(q.starts, q.joins),
						'Median wait ' + seconds(q.wait),
					]
				: []),
		].join(' · ');
	}
	return (
		<Panel
			title="Peak hours"
			detail="Each cell combines the same weekday and hour across the selected dates. Stronger colors indicate higher values."
		>
			{ranked && (
				<ToggleGroup
					type="single"
					size="sm"
					value={metric}
					aria-label="Heatmap metric"
					className="flex-wrap"
					onValueChange={(v) => {
						if (v) {
							setMetric(v);
							setSelected(null);
						}
					}}
				>
					{['Matches', 'Searches', 'Start rate', 'Wait'].map((m) => (
						<ToggleGroupItem key={m} value={m}>
							{m}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			)}
			<div className="overflow-x-auto pb-1">
				<div className="grid min-w-[420px] grid-cols-[34px_repeat(24,minmax(0,1fr))] items-center gap-1 p-1">
					<span className="text-text/60 text-xs">UTC</span>
					{values.slice(0, 24).map((_, i) => (
						<span key={i} className="text-text/60 text-center text-[10px]">
							{i % 2 === 0 ? hour(i) : ''}
						</span>
					))}
					{values.map((value, i) => (
						<React.Fragment key={i}>
							{i % 24 === 0 && (
								<span className="text-text/65 text-xs">{weekdays[i / 24]}</span>
							)}
							<button
								type="button"
								aria-label={describe(i)}
								tabIndex={i === index ? 0 : -1}
								className={cn(
									'bg-tmo-module/5 relative h-6 overflow-hidden rounded-sm',
									{
										'ring-text/65 ring-offset-module ring-1 ring-offset-1':
											index === i,
									},
								)}
								onFocus={() => setSelected(i)}
								onClick={() => setSelected(i)}
								onPointerEnter={(event) => {
									if (event.pointerType === 'mouse') setSelected(i);
								}}
								onKeyDown={(event) => {
									const delta = {
										ArrowRight: 1,
										ArrowLeft: -1,
										ArrowUp: -24,
										ArrowDown: 24,
									}[event.key];
									if (!delta) return;
									event.preventDefault();
									event.currentTarget.parentElement
										?.querySelectorAll('button')
										[i + delta]?.focus();
								}}
							>
								<span
									className={cn('absolute inset-0 bg-teal-500', {
										'bg-amber-500': metric === 'Wait',
									})}
									style={{
										opacity:
											value === null ||
											!scale ||
											(value === 0 && metric !== 'Start rate')
												? 0
												: 0.16 + (0.84 * value) / scale,
									}}
								/>
							</button>
						</React.Fragment>
					))}
				</div>
			</div>
			<div className="text-text/75 text-sm tabular-nums" role="status">
				{describe(index)}
			</div>
		</Panel>
	);
}
