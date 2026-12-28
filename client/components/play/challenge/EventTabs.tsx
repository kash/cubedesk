import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {EVENT_TYPES, EventType} from '@/util/cubes/event_types';
import {Clock, EyeSlash, HandPalm} from 'phosphor-react';
import React from 'react';

const events = Object.values(EVENT_TYPES).filter((event) => event.scramble !== 'none');

const shortNames: Record<string, string> = {
	'333mirror': 'Mirror',
	'222oh': '2x2 OH',
	'333oh': '3x3 OH',
};

interface Props {
	value: string;
	panelId: string;
	disabled: boolean;
	onChange: (event: string) => void;
}

export default function EventTabs({value, panelId, disabled, onChange}: Props) {
	return (
		<ToggleGroup
			type="single"
			role="tablist"
			aria-label="Event"
			value={value}
			disabled={disabled}
			onValueChange={(id) => {
				if (id) onChange(id);
			}}
			className="border-tmo-module/15 bg-module grid w-full grid-cols-4 gap-1 rounded-xl border p-1 @2xl:grid-cols-8"
		>
			{events.map((event) => (
				<ToggleGroupItem
					key={event.id}
					id={`${panelId}-${event.id}`}
					value={event.id}
					role="tab"
					aria-checked={undefined}
					aria-selected={event.id === value}
					aria-controls={panelId}
					aria-label={event.name}
					title={event.name}
					onFocus={() => onChange(event.id)}
					className="text-text/65 hover:text-text data-[state=on]:bg-primary/10 data-[state=on]:text-primary data-[state=on]:ring-primary/30 h-16 min-w-0 flex-col gap-1 rounded-lg px-0 text-xs data-[state=on]:ring-1 data-[state=on]:ring-inset [&_svg]:size-6"
				>
					<EventIcon event={event} />
					{shortNames[event.id] ?? event.name}
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}

const puzzlePaths: Record<string, string> = {
	pyram: 'M12 2 1 21h22ZM5 14h14M8.5 8h7M5 14l4 7M8.5 8 16 21M19 14l-4 7M15.5 8 8 21',
	minx: 'M12 1 22 8l-4 12H6L2 8ZM12 6l6 4-2 7H8l-2-7ZM12 1v5M2 8l4 2M22 8l-4 2M6 20l2-3M18 20l-2-3',
	fto: 'M12 1 2 12l10 11 10-11ZM2 12l10 3 10-3M12 1v22M7 6.5l5 1.5 5-1.5M7 17.5l5 1.5 5-1.5',
	sq1: 'M2 3h20v18H2ZM2 10h20M2 14h20M8 3l3 7v4l3 7M16 3l-3 7M8 21l3-7',
	skewb: 'M2 7 12 1l10 6v10l-10 6-10-6ZM2 7l10 6 10-6M12 13v10M7 4l10 6v10l5-8M2 12l5 8V10l10-6M2 12l5-2 5 8 5-8 5 2',
	'333mirror': 'M2 2h20v20H2ZM2 6h20M2 14h20M9 2v20M18 2v20',
};

function EventIcon({event}: {event: EventType}) {
	if (event.id === 'clock') return <Clock aria-hidden="true" />;
	if (event.id === '333bl') return <EyeSlash aria-hidden="true" />;
	if (event.id.endsWith('oh')) return <HandPalm aria-hidden="true" />;

	const path = puzzlePaths[event.id];
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			stroke="currentColor"
			fill="none"
			strokeWidth="1.5"
			strokeLinejoin="round"
		>
			{path ? <path d={path} /> : <CubeGrid size={event.size ?? 3} />}
		</svg>
	);
}

function CubeGrid({size}: {size: number}) {
	const grid = Array.from({length: size - 1}, (_, i) => {
		const offset = (10 * (i + 1)) / size;
		return `M${offset} 0v10M0 ${offset}h10`;
	}).join('');
	return (
		<>
			<path d="M12 1 22 6.5v11L12 23 2 17.5v-11ZM2 6.5 12 12l10-5.5M12 12v11" />
			<g strokeWidth={1.8 / Math.sqrt(size)}>
				<path d={grid} transform="matrix(1 .55 -1 .55 12 1)" />
				<path d={grid} transform="matrix(1 .55 0 1.1 2 6.5)" />
				<path d={grid} transform="matrix(1 -.55 0 1.1 12 12)" />
			</g>
		</>
	);
}
