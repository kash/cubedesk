import Avatar from '@/components/common/avatar/Avatar';
import CopyText from '@/components/common/CopyText';
import ScrambleVisual from '@/components/modules/scramble/ScrambleVisual';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {SolveSummary} from '@/types/solve';
import {cn} from '@/util/cn';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useSettings} from '@/util/hooks/useSettings';
import {getTimeString} from '@/util/time';
import dayjs from 'dayjs';
import {Check, Cube, DotsThree, Trash} from 'phosphor-react';
import React from 'react';

interface Props {
	solve: SolveSummary;
	user?: React.ComponentProps<typeof Avatar>['user'];
	shareLink?: React.ReactNode;
	actions?: {
		deleteSolve: () => void;
		setPenalty: (penalty: Pick<SolveSummary, 'dnf' | 'plus_two'>) => void;
	};
	children?: React.ReactNode;
}

function Penalty({solve, actions}: Pick<Props, 'solve' | 'actions'>) {
	if (!actions) {
		return (
			<>
				{solve.plus_two && <Badge variant="warning">+2</Badge>}
				{solve.dnf && <Badge variant="destructive">DNF</Badge>}
			</>
		);
	}

	return (
		<ToggleGroup
			type="single"
			aria-label="Solve penalty"
			value={solve.dnf ? 'dnf' : solve.plus_two ? 'plusTwo' : 'ok'}
			onValueChange={(value) => {
				if (value)
					actions.setPenalty({dnf: value === 'dnf', plus_two: value === 'plusTwo'});
			}}
			className="border-tmo-background/15 bg-tmo-background/5 grid w-[168px] max-w-full grid-cols-3 gap-0.5 rounded-[10px] border p-[3px] max-[550px]:w-[32vw] max-[550px]:gap-px max-[550px]:p-0.5"
		>
			<ToggleGroupItem
				value="ok"
				className="text-text/70 h-7 min-w-0 gap-1 px-0 text-[13px] max-[550px]:text-xs"
			>
				<Check weight="bold" className="max-[550px]:hidden" />
				OK
			</ToggleGroupItem>
			<ToggleGroupItem
				value="plusTwo"
				className="text-text/70 data-[state=on]:bg-warning/15 data-[state=on]:text-warning h-7 min-w-0 px-0 text-[13px] max-[550px]:text-xs"
			>
				+2
			</ToggleGroupItem>
			<ToggleGroupItem
				value="dnf"
				className="text-text/70 data-[state=on]:bg-error/15 data-[state=on]:text-error h-7 min-w-0 px-0 text-[13px] max-[550px]:text-xs"
			>
				DNF
			</ToggleGroupItem>
		</ToggleGroup>
	);
}

export default function SolveDetails({solve, user, shareLink, actions, children}: Props) {
	const timerFontFamily = useSettings('timer_font_family');
	const time = getTimeString(solve.time);
	const event = getEventTypeInfoById(solve.event_type)?.name ?? solve.event_type;
	const scramble = solve.scramble?.trim();

	return (
		<div data-solve-details className="px-[clamp(16px,4.4vw,28px)]">
			<header className="flex min-h-12 items-start justify-between gap-2 pt-4 pr-10">
				<div className="flex min-h-8 min-w-0 items-center gap-2.5 max-[550px]:flex-col max-[550px]:items-start max-[550px]:gap-0">
					{user && <Avatar tiny user={user} hideBadges />}
					{solve.ended_at != null && (
						<>
							{user && (
								<span className="bg-text/40 size-[3px] shrink-0 rounded-full max-[550px]:hidden" />
							)}
							<time
								className={cn(
									'text-text/65 shrink-0 text-[13px] max-[550px]:text-xs',
									{'max-[550px]:pl-8': !!user},
								)}
							>
								{dayjs(Number(solve.ended_at)).format('MMM D, YYYY [at] h:mm A')}
							</time>
						</>
					)}
				</div>
				<div className="flex items-center gap-1">
					{shareLink}
					{actions && (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant="ghost" size="icon-sm" aria-label="More actions">
									<DotsThree weight="bold" className="size-5" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end">
								<DropdownMenuItem
									onSelect={actions.deleteSolve}
									className="text-error data-[highlighted]:bg-error/10"
								>
									<Trash />
									Delete solve
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					)}
				</div>
			</header>
			<div
				className={cn('grid items-center py-[26px] max-[550px]:py-5', {
					'grid-cols-[46%_54%]': !!scramble,
				})}
			>
				<div className="@container flex min-w-0 flex-col items-center gap-2.5">
					<div className="text-text/80 flex items-center gap-1.5 text-center text-sm font-medium max-[550px]:text-xs">
						<Cube className="size-4 shrink-0" />
						{event.replace(/(\d)x(?=\d)/g, '$1×')}
					</div>
					<h2
						className={cn(
							'-mt-1 mb-1.5 pr-[0.065em] leading-[1.13] font-medium tracking-[-0.075em] whitespace-nowrap slashed-zero tabular-nums',
							{
								'text-warning': solve.plus_two && !solve.dnf,
								'text-error': solve.dnf,
							},
						)}
						style={{
							fontFamily: timerFontFamily + ', monospace',
							fontSize: `min(72px, 29cqw, ${155 / time.length}cqw)`,
						}}
					>
						{time}
					</h2>
					<Penalty solve={solve} actions={actions} />
				</div>
				{scramble && (
					<div className="w-4/5 max-w-[242px] justify-self-center max-[550px]:w-[87%]">
						<ScrambleVisual eventType={solve.event_type} scramble={scramble} />
					</div>
				)}
			</div>
			{scramble && (
				<section className="border-tmo-background/15 border-t pt-3.5 pb-5">
					<div className="mb-2 flex items-center justify-between">
						<h3 className="text-text/90 m-0 text-sm font-semibold">Scramble</h3>
						<CopyText
							text={scramble}
							buttonProps={{
								variant: 'ghost',
								size: 'sm',
								title: 'Copy scramble',
								'aria-label': 'Copy scramble',
								children: 'Copy',
								className: 'text-text/70 -mr-2 flex-row-reverse px-2 text-xs',
							}}
						/>
					</div>
					<p className="m-0 font-mono text-[clamp(13.5px,2.5vw,16px)] leading-[1.8] font-medium tracking-[-0.035em] text-balance wrap-anywhere select-all">
						{scramble}
					</p>
				</section>
			)}
			{children}
		</div>
	);
}
