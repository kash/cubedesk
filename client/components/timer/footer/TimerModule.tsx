import SelectField from '@/components/common/inputs/SelectField';
import History from '@/components/modules/history/History';
import LastSolve from '@/components/modules/last-solve/LastSolve';
import CustomizeStats from '@/components/modules/quick-stats/customize-stats/CustomizeStats';
import QuickStats from '@/components/modules/quick-stats/QuickStats';
import Scramble from '@/components/modules/scramble/ScrambleVisual';
import SolvesPerDay from '@/components/modules/solves-per-day/SolvesPerDay';
import TimeChart from '@/components/modules/time-chart/TimeChart';
import TimeDistro from '@/components/modules/time-distro/TimeDistro';
import {TimerModuleDropdownOptions, TimerModuleType} from '@/components/timer/@types/enums';
import {FooterModuleData, TimerCustomModuleOptions} from '@/components/timer/@types/interfaces';
import {resolveModuleVisual} from '@/components/timer/footer/helpers/resolveModuleVisual';
import {useTimerContext, useTimerFooterContext} from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogHeader} from '@/components/ui/dialog';
import {Spinner} from '@/components/ui/spinner';
import {useSolveSyncState} from '@/db/persist/sync-status';
import {setSetting} from '@/db/settings/update';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useSettings} from '@/util/hooks/useSettings';
import {snakeCase} from '@/util/strings/snakify';
import {Gear} from 'phosphor-react';
import React, {ReactNode} from 'react';

interface Props {
	index: number;
	moduleType?: TimerModuleType;
	customOptions?: TimerCustomModuleOptions;
}

function CustomModulePart(props: {
	customBody: NonNullable<TimerCustomModuleOptions['customBody']>;
	part: keyof FooterModuleData;
}) {
	const context = useTimerContext();
	return <>{props.customBody(context)[props.part]}</>;
}

export default React.memo(TimerModule);

function TimerModule(props: Props) {
	const [customizeStatsDialog, setCustomizeStatsDialog] = React.useState<{
		props: React.ComponentProps<typeof CustomizeStats>;
		title: React.ReactNode;
		description: React.ReactNode;
		width: number;
	} | null>(null);

	const {index, moduleType, customOptions} = props;

	const context = useTimerFooterContext();
	const {scramble, eventType, solvesFilter} = context;
	const mobileMode = useGeneral('mobile_mode');

	const timerModules = useSettings('timer_modules');
	const syncState = useSolveSyncState();

	if (typeof moduleType !== 'string' && !customOptions) {
		return <div className="">{moduleType}</div>;
	}

	function selectVisual(newModuleType: TimerModuleType) {
		const newTimerModules = [...timerModules];
		if (newTimerModules.length <= index) {
			newTimerModules.push(newModuleType);
		} else {
			newTimerModules[index] = newModuleType;
		}
		setSetting('timer_modules', newTimerModules);
	}

	const moduleMap: Partial<Record<TimerModuleType, FooterModuleData>> = {
		[TimerModuleType.HISTORY]: {
			module: <History filterOptions={solvesFilter} hotKeysEnabled />,
		},
		[TimerModuleType.LAST_SOLVE]: {
			module: <LastSolve filterOptions={solvesFilter} />,
		},
		[TimerModuleType.STATS]: {
			module: <QuickStats filterOptions={solvesFilter} />,
			actions: (
				<Button
					type="button"
					aria-label="Customize Stats"
					title="Customize Stats"
					variant="ghost"
					size="icon-lg"
					className={cn('border-tmo-module/10 rounded-l-none border-l', {
						'size-9 rounded-none': mobileMode,
					})}
					onClick={() =>
						setCustomizeStatsDialog({
							props: {filterOptions: solvesFilter},
							title: 'Customize Stats',
							description: 'Choose a block in the preview, then make it yours.',
							width: 960,
						})
					}
				>
					<Gear size={18} />
				</Button>
			),
		},
		[TimerModuleType.SCRAMBLE]: {
			module: <Scramble eventType={eventType} scramble={scramble} />,
		},
		[TimerModuleType.SOLVE_GRAPH]: {
			module: <TimeChart filterOptions={solvesFilter} />,
		},
		[TimerModuleType.TIME_DISTRO]: {
			module: <TimeDistro filterOptions={solvesFilter} />,
		},
		[TimerModuleType.CONSISTENCY]: {
			module: <SolvesPerDay filterOptions={solvesFilter} days={14} />,
		},
		[TimerModuleType.NONE]: {
			module: null,
		},
		...customOptions?.additionalDropdownTypes,
	};

	const moduleDropdownOptions: TimerModuleDropdownOptions[] = customOptions?.dropdownOptions || [
		{label: 'Solves', value: TimerModuleType.HISTORY},
		{label: 'Stats', value: TimerModuleType.STATS},
		{label: 'Last Solve', value: TimerModuleType.LAST_SOLVE},
		{label: 'Scramble', value: TimerModuleType.SCRAMBLE},
		{label: 'Consistency', value: TimerModuleType.CONSISTENCY},
		{label: 'Time Graph', value: TimerModuleType.SOLVE_GRAPH},
		{label: 'Time Distribution', value: TimerModuleType.TIME_DISTRO},
		{label: 'None', value: TimerModuleType.NONE},
	];

	const currentModuleName = moduleDropdownOptions.find(
		(option) => option.value === moduleType,
	)?.label;

	let visual: FooterModuleData;
	if (customOptions?.customBody) {
		visual = {
			module: <CustomModulePart customBody={customOptions.customBody} part="module" />,
			actions: <CustomModulePart customBody={customOptions.customBody} part="actions" />,
		};
	} else {
		const visualType = customOptions?.moduleType || snakeCase(moduleType ?? '');
		visual = resolveModuleVisual(moduleMap, visualType, {module: null});
	}

	const needsSolves =
		!context.incognito &&
		!customOptions &&
		moduleType !== TimerModuleType.SCRAMBLE &&
		moduleType !== TimerModuleType.NONE;
	if (syncState === 'downloading' && needsSolves) {
		visual = {
			module: (
				<div className="text-text/60 flex h-full w-full items-center justify-center gap-2 text-sm">
					<Spinner className="size-4" aria-hidden />
					Loading solves
				</div>
			),
		};
	}

	let dropdown: ReactNode = (
		<div
			className={cn(
				'timer-surface border-tmo-module/10 bg-module absolute z-40 flex items-center border transition-opacity duration-150 ease-in-out',
				{
					'top-0 left-1/2 -translate-x-1/2 rounded-b-md border-t-0 opacity-0 shadow-lg group-hover:opacity-100 focus-within:opacity-100 has-[[data-state=open]]:opacity-100':
						!mobileMode,
					// In mobile, sit in the row above the footer (next to the hide/show toggle)
					'border-tmo-module/15 bottom-[calc(100%+9px)] -left-px h-9 overflow-hidden rounded-md opacity-100 shadow-xs':
						mobileMode,
				},
			)}
		>
			<SelectField
				label="Timer module"
				value={moduleType || ''}
				text={currentModuleName}
				onValueChange={(value) => selectVisual(value as TimerModuleType)}
				align="center"
				triggerProps={{
					className: cn('h-10 rounded-none border-0 bg-transparent px-4 shadow-none', {
						'h-9': mobileMode,
					}),
				}}
				maxHeight={240}
				options={moduleDropdownOptions.map((option) => ({
					value: option.value,
					text: option.label,
				}))}
			/>
			{visual.actions}
		</div>
	);

	if (customOptions?.hideAllOptions) {
		dropdown = null;
	}

	const wrapperClass = [
		'group',
		'relative',
		'box-border',
		'h-full',
		'w-full',
		'overflow-hidden',
		'p-2.5',
	];
	if (mobileMode) {
		wrapperClass.push('!overflow-visible');
		if (index > 0) {
			wrapperClass.push('hidden');
		}
	}
	if (context.timerLayout === 'left' || context.timerLayout === 'right') {
		if (index === 2) {
			wrapperClass.push('[@media(max-height:850px)]:!hidden');
		} else if (index === 1) {
			wrapperClass.push('[@media(max-height:600px)]:!hidden');
		}
	}

	return (
		<>
			<div className={wrapperClass.join(' ')}>
				{dropdown}
				<div
					className={cn('h-full w-full transition-opacity duration-200', {
						'opacity-40': syncState !== 'idle' && needsSolves,
					})}
				>
					{visual.module}
				</div>
			</div>
			<Dialog
				open={customizeStatsDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setCustomizeStatsDialog(null);
					}
				}}
			>
				{customizeStatsDialog && (
					<DialogContent width={customizeStatsDialog.width}>
						<DialogHeader
							title={customizeStatsDialog.title}
							description={customizeStatsDialog.description}
						/>
						<CustomizeStats {...customizeStatsDialog.props} />
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}
