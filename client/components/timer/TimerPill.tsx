import {cn} from '@/util/cn';
import {X} from 'phosphor-react';
import React from 'react';

const contentClass =
	'text-text flex min-w-0 items-center gap-1.5 py-1.5 pl-3 text-center text-xs font-medium [overflow-wrap:anywhere]';

export const timerPillActionClass = cn(
	contentClass,
	'focus-visible:ring-text/40 rounded-full pr-1 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none',
);

interface Props extends React.ComponentProps<'div'> {
	dismiss?: {label: string; onClick: () => void};
}

export default function TimerPill({children, className, dismiss, ...props}: Props) {
	return (
		<div
			{...props}
			className={cn(
				'border-tmo-module/15 w-fit max-w-full rounded-full border bg-[color-mix(in_srgb,rgb(var(--module-color)),rgb(var(--text-color))_14%)] shadow-lg',
				dismiss ? 'flex items-center pr-0.5' : [contentClass, 'pr-3'],
				className,
			)}
		>
			{children}
			{dismiss && (
				<button
					type="button"
					aria-label={dismiss.label}
					onClick={dismiss.onClick}
					className="text-text/50 hover:bg-tmo-module/10 hover:text-text focus-visible:ring-text/40 -my-0.5 flex size-8 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
				>
					<X className="size-3.5" aria-hidden="true" />
				</button>
			)}
		</div>
	);
}
