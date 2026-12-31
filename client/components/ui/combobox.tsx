import {Button} from '@/components/ui/button';
import {cn} from '@/util/cn';
import {CaretDown, Check} from 'phosphor-react';
import React from 'react';
import {Command, CommandEmpty, CommandInput, CommandItem, CommandList} from './command';
import {Popover, PopoverContent, PopoverTrigger} from './popover';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from './select';

export interface ComboboxProps {
	value: string;
	onValueChange?: (value: string) => void;
	options: {value: string; text: string; disabled?: boolean}[];
	label: string;
	text?: string;
	placeholder?: string;
	footerAction?: {label: React.ReactNode; onSelect: () => void};
	disabled?: boolean;
	triggerProps?: React.ComponentProps<'button'>;
	align?: 'start' | 'center' | 'end';
	// When false, renders a plain select (no search input) so mobile keyboards don't pop up
	searchable?: boolean;
}
export function Combobox({
	value,
	onValueChange,
	options,
	label,
	text,
	placeholder = 'Select option',
	footerAction,
	disabled,
	triggerProps,
	align = 'start',
	searchable = true,
}: ComboboxProps) {
	const [open, setOpen] = React.useState(false);

	if (!searchable && !footerAction) {
		const displayText =
			text || options.find((option) => option.value === value)?.text || placeholder;
		return (
			<Select value={value} onValueChange={(v) => onValueChange?.(v)} disabled={disabled}>
				<SelectTrigger
					aria-label={label}
					className={triggerProps?.className}
					onClick={(event) => event.stopPropagation()}
				>
					<SelectValue placeholder={placeholder}>
						<span className="truncate">{displayText}</span>
					</SelectValue>
				</SelectTrigger>
				<SelectContent align={align}>
					{options.map((option) => (
						<SelectItem
							key={option.value}
							value={option.value}
							disabled={option.disabled}
						>
							{option.text}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		);
	}
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button
					{...triggerProps}
					type="button"
					role="combobox"
					aria-expanded={open}
					aria-label={label}
					disabled={disabled || triggerProps?.disabled}
					variant="outline"
					className={cn('justify-between', triggerProps?.className)}
					onClick={(event) => {
						event.stopPropagation();
						triggerProps?.onClick?.(event);
					}}
				>
					<span className="truncate">
						{text ||
							options.find((option) => option.value === value)?.text ||
							placeholder}
					</span>
					<CaretDown className="size-4 opacity-60" />
				</Button>
			</PopoverTrigger>
			<PopoverContent
				align={align}
				className="flex max-h-(--radix-popover-content-available-height) w-[max(16rem,var(--radix-popover-trigger-width))] flex-col p-0"
				onClick={(event) => event.stopPropagation()}
			>
				<Command label={label} tabIndex={searchable ? undefined : 0}>
					{searchable && <CommandInput placeholder={`Search ${label.toLowerCase()}…`} />}
					<CommandList>
						<CommandEmpty>No results found.</CommandEmpty>
						{options.map((option) => (
							<CommandItem
								key={option.value}
								value={option.value}
								keywords={[option.text]}
								disabled={option.disabled}
								onSelect={() => {
									setOpen(false);
									onValueChange?.(option.value);
								}}
							>
								<Check
									className={cn('size-4', {'opacity-0': option.value !== value})}
								/>
								{option.text}
							</CommandItem>
						))}
					</CommandList>
				</Command>
				{footerAction && (
					<div className="border-tmo-module/15 shrink-0 border-t p-1">
						<Button
							variant="ghost"
							className="w-full justify-start px-2"
							onClick={() => {
								setOpen(false);
								footerAction.onSelect();
							}}
						>
							{footerAction.label}
						</Button>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}
