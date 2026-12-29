import {Combobox} from '@/components/ui/combobox';
import {CHALLENGE_TARGETS} from '@/shared/match/challenge';
import {cn} from '@/util/cn';
import {EVENT_TYPES} from '@/util/cubes/event_types';
import React, {useId} from 'react';

const cubes = [EVENT_TYPES['222'], EVENT_TYPES['333'], EVENT_TYPES['444']];
const moreEvents = Object.values(EVENT_TYPES)
	.filter((event) => event.id !== 'other' && !cubes.includes(event))
	.map(({id, name}) => ({value: id, text: name}));

export type ChallengeTarget = (typeof CHALLENGE_TARGETS)[number];

interface Props {
	event: string;
	target: ChallengeTarget;
	onEventChange: (event: string) => void;
	onTargetChange: (target: ChallengeTarget) => void;
	allowMoreEvents?: boolean;
	disabled: boolean;
}

export default function ChallengeOptions({
	event,
	target,
	onEventChange,
	onTargetChange,
	allowMoreEvents,
	disabled,
}: Props) {
	const group = useId();

	return (
		<>
			<fieldset disabled={disabled} className="grid min-w-0 grid-cols-3">
				<legend className="sr-only">Event</legend>
				{cubes.map(({id, name, size}) => (
					<label
						key={id}
						className="group has-focus-visible:ring-primary/50 relative flex cursor-pointer flex-col items-center gap-2 rounded-lg py-1 has-focus-visible:ring-2"
					>
						<input
							type="radio"
							name={group}
							value={id}
							aria-label={name}
							checked={event === id}
							onChange={() => onEventChange(id)}
							className="peer sr-only"
						/>
						<CubeIcon size={size ?? 3} />
						<span className="text-text/50 peer-checked:text-tmo-module group-hover:text-text/80 text-xs font-medium peer-checked:font-bold">
							{name.replace('x', '×')}
						</span>
					</label>
				))}
			</fieldset>
			{allowMoreEvents && (
				<Combobox
					label="More events"
					placeholder="More events"
					value={event}
					options={moreEvents}
					onValueChange={onEventChange}
					disabled={disabled}
					align="center"
					triggerProps={{
						className: cn(
							'mx-auto flex h-8 border-transparent bg-transparent shadow-none',
							{
								'text-text/60': cubes.some(({id}) => id === event),
								'bg-tmo-module/10 text-text font-bold': moreEvents.some(
									({value}) => value === event,
								),
							},
						),
					}}
				/>
			)}
			<NumberChoices
				label="First to"
				options={CHALLENGE_TARGETS}
				value={target}
				onChange={onTargetChange}
				disabled={disabled}
			/>
		</>
	);
}

export function NumberChoices<T extends number>({
	label,
	options,
	value,
	onChange,
	disabled,
}: {
	label: string;
	options: readonly T[];
	value: T;
	onChange: (value: T) => void;
	disabled: boolean;
}) {
	const group = useId();
	return (
		<fieldset disabled={disabled} className="min-w-0">
			<legend className="text-text/50 flex w-full items-center gap-3 text-[11px] font-semibold tracking-widest uppercase before:h-px before:flex-1 before:bg-current before:opacity-20 after:h-px after:flex-1 after:bg-current after:opacity-20">
				{label}
			</legend>
			<div className="mt-1 flex">
				{options.map((count) => (
					<label
						key={count}
						className="group has-focus-visible:ring-primary/50 flex h-10 flex-1 cursor-pointer items-center justify-center rounded-lg has-focus-visible:ring-2"
					>
						<input
							type="radio"
							name={group}
							value={count}
							checked={value === count}
							onChange={() => onChange(count)}
							className="peer sr-only"
						/>
						<span className="text-text/45 peer-checked:text-tmo-module group-hover:text-text/80 text-xl font-medium tabular-nums peer-checked:font-bold">
							{count}
						</span>
					</label>
				))}
			</div>
		</fieldset>
	);
}

function CubeIcon({size}: {size: number}) {
	const step = 30 / size;
	const stickers = Array.from({length: size * size}, (_, i) => (
		<rect
			key={i}
			x={(i % size) * step + 0.65}
			y={Math.floor(i / size) * step + 0.65}
			width={step - 1.3}
			height={step - 1.3}
			rx={1.2}
		/>
	));

	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 64 67"
			className="size-14 opacity-50 grayscale transition-[opacity,filter] group-hover:opacity-75 peer-checked:opacity-100 peer-checked:grayscale-0"
		>
			<path
				fill="#101217"
				stroke="#101217"
				strokeWidth="2"
				strokeLinejoin="round"
				d="M32 1 62 16.6v33L32 65.2 2 49.6v-33Z"
			/>
			<g fill="#f5f6fa" transform="matrix(1 .52 -1 .52 32 1)">
				{stickers}
			</g>
			<g fill="#27cf8a" transform="matrix(1 .52 0 1.1 2 16.6)">
				{stickers}
			</g>
			<g fill="#fa5151" transform="matrix(1 -.52 0 1.1 32 32.2)">
				{stickers}
			</g>
		</svg>
	);
}
