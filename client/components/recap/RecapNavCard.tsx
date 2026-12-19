import {useRecapEntry} from '@/components/recap/useRecapEntry';
import {Button} from '@/components/ui/button';
import {cn} from '@/util/cn';
import {ArrowRight} from 'phosphor-react';
import React, {useId} from 'react';

function RecapIcon({year, className}: {year: number; className: string}) {
	const cover = useId();

	return (
		<svg className={className} viewBox="0 0 28 28" aria-hidden="true">
			<defs>
				<linearGradient id={cover} x1="0" y1="0" x2="0.7" y2="1">
					<stop stopColor="#f5f5f5" />
					<stop offset="1" stopColor="#bdbdbd" />
				</linearGradient>
			</defs>
			<rect
				x="7"
				y="4"
				width="18"
				height="21"
				rx="4"
				fill="#888888"
				transform="rotate(14 16 14)"
			/>
			<g transform="rotate(-8 11.5 14)">
				<rect x="2" y="4" width="19" height="21" rx="4" fill="#505050" />
				<rect x="2" y="2.5" width="19" height="21" rx="4" fill={`url(#${cover})`} />
				<text
					x="11.25"
					y="17.5"
					textAnchor="middle"
					fontSize="12.5"
					fontWeight="800"
					letterSpacing="-0.6"
					fill="#1a1a1a"
				>
					{String(year).slice(-2)}
				</text>
			</g>
		</svg>
	);
}

interface Props {
	collapsed: boolean;
	className?: string;
}

export default function RecapNavCard({collapsed, className}: Props) {
	const {year, openRecap, dialog} = useRecapEntry();

	if (!year) {
		return null;
	}

	return (
		<>
			<Button
				variant="ghost"
				size={collapsed ? 'icon-lg' : 'default'}
				className={cn(className, {
					'border-tmo-module/10 from-tmo-module/5 to-tmo-module/[0.02] h-auto w-full gap-3 rounded-xl border bg-linear-to-br p-3 text-left':
						!collapsed,
				})}
				aria-label={`Open your ${year} recap`}
				title={collapsed ? `Your ${year} recap` : undefined}
				onClick={openRecap}
			>
				<RecapIcon year={year} className={collapsed ? 'size-7' : 'size-11'} />
				{!collapsed && (
					<>
						<span className="flex min-w-0 flex-1 flex-col gap-0.5">
							<strong className="font-semibold">{year} recap</strong>
							<span className="text-text/60 text-xs font-normal">
								Your year in cubing
							</span>
						</span>
						<ArrowRight className="text-text/60" weight="bold" aria-hidden="true" />
					</>
				)}
			</Button>
			{dialog}
		</>
	);
}
