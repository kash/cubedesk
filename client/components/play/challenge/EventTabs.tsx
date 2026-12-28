import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {EVENT_TYPES} from '@/util/cubes/event_types';
import React from 'react';

const events = [EVENT_TYPES['222'], EVENT_TYPES['333'], EVENT_TYPES['444']];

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
			className="border-tmo-module/15 bg-module grid h-10 w-full grid-cols-3 border p-1 @lg:w-fit"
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
					onFocus={() => onChange(event.id)}
					className="text-text/65 hover:text-text data-[state=on]:bg-primary/15 data-[state=on]:text-primary h-8 min-w-0 gap-1.5 px-1 @lg:px-3 [&_svg]:size-5"
				>
					<CubeIcon size={event.size} />
					{event.name}
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}

function CubeIcon({size = 3}: {size?: number}) {
	const grid = Array.from({length: size - 1}, (_, i) => {
		const offset = (10 * (i + 1)) / size;
		return `M${offset} 0v10M0 ${offset}h10`;
	}).join('');
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			stroke="currentColor"
			fill="none"
			strokeWidth="1.5"
			strokeLinejoin="round"
		>
			<path d="M12 1 22 6.5v11L12 23 2 17.5v-11ZM2 6.5 12 12l10-5.5M12 12v11" />
			<g strokeWidth={1.8 / Math.sqrt(size)}>
				<path d={grid} transform="matrix(1 .55 -1 .55 12 1)" />
				<path d={grid} transform="matrix(1 .55 0 1.1 2 6.5)" />
				<path d={grid} transform="matrix(1 -.55 0 1.1 12 12)" />
			</g>
		</svg>
	);
}
