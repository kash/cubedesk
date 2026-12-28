import type {DuelMetrics} from '@/server/models/duel_metrics';
import {Card} from '@/components/ui/card';
import React, {ReactNode} from 'react';

export type WindowStats = DuelMetrics['windows'][number];

export function percent(count: number, total: number) {
	return total ? ((100 * count) / total).toFixed(1) + '%' : '—';
}

export function seconds(value: number | null) {
	return value === null ? '—' : Math.max(0, value).toFixed(1) + 's';
}

export function Panel({
	title,
	detail,
	children,
}: {
	title: string;
	detail?: ReactNode;
	children: ReactNode;
}) {
	return (
		<Card className="min-w-0 gap-4 p-4 sm:p-6">
			<div>
				<h3 className="text-base font-semibold">{title}</h3>
				{detail && <p className="text-text/60 mt-1 text-xs leading-relaxed">{detail}</p>}
			</div>
			{children}
		</Card>
	);
}

export function Stats({rows}: {rows: [string, ReactNode, ReactNode][]}) {
	return (
		<div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
			{rows.map(([label, value, detail]) => (
				<Card key={label} className="gap-1 p-4 sm:p-5">
					<h3 className="text-text/65 text-sm">{label}</h3>
					<div className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
						{value}
					</div>
					<div className="text-text/55 text-xs">{detail}</div>
				</Card>
			))}
		</div>
	);
}

export function Rates({rows}: {rows: [string, number, number][]}) {
	return (
		<dl className="space-y-3">
			{rows.map(([label, value, total]) => (
				<div key={label}>
					<div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
						<dt>{label}</dt>
						<dd className="flex shrink-0 items-baseline gap-3 tabular-nums">
							<span className="text-text/60 text-xs">
								{value.toLocaleString()} / {total.toLocaleString()}
							</span>
							<strong className="w-14 text-right font-medium">
								{percent(value, total)}
							</strong>
						</dd>
					</div>
					<div className="bg-tmo-module/10 h-1.5 overflow-hidden rounded-full">
						<div
							className="h-full rounded-full bg-teal-500"
							style={{width: total ? percent(value, total) : 0}}
						/>
					</div>
				</div>
			))}
		</dl>
	);
}

export function Counts({rows}: {rows: [string, number][]}) {
	return (
		<dl className="grid grid-cols-1 gap-x-5 gap-y-2 text-sm sm:grid-cols-2">
			{rows.map(([key, value]) => (
				<div
					className="border-tmo-module/10 flex items-baseline justify-between gap-2 border-b pb-1.5"
					key={key}
				>
					<dt className="text-text/70">{key}</dt>
					<dd className="font-medium tabular-nums">{value.toLocaleString()}</dd>
				</div>
			))}
		</dl>
	);
}
