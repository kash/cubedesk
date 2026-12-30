import EventPicker from '@/components/common/EventPicker';
import ActionMenu from '@/components/common/inputs/ActionMenu';
import SelectField from '@/components/common/inputs/SelectField';
import GuestHeader from '@/components/layout/GuestHeader';
import CreateNewSession from '@/components/sessions/CreateNewSession';
import SessionSwitcher from '@/components/sessions/SessionPicker';
import StackMatPicker from '@/components/settings/stackmat-picker/StackMatPicker';
import {smartCubeSelected, smartTimerSelected} from '@/components/timer/helpers/util';
import {useTimerContext} from '@/components/timer/Timer';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent} from '@/components/ui/dialog';
import {
	TooltipContent,
	TooltipProvider,
	TooltipRoot,
	TooltipTrigger,
} from '@/components/ui/tooltip';
import {AllSettings} from '@/db/settings/query';
import {setEventType, setSetting} from '@/db/settings/update';
import {toggleSetting} from '@/db/settings/update';
import {useFullscreen} from '@/util/hooks/useFullscreen';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useMe} from '@/util/hooks/useMe';
import {useSettings} from '@/util/hooks/useSettings';
import {isSmartCubeEvent} from '@/util/smart-cube/puzzle';
import {useTimerHotkeys} from '@/util/timer/hotkeys';
import {clsx} from 'clsx';
import {
	Bluetooth,
	CrosshairSimple,
	Cube,
	Detective,
	FrameCorners,
	GearSix,
	HandPointing,
	Keyboard,
	MagnifyingGlassPlus,
	Plus,
	Timer,
	X,
} from 'phosphor-react';
import React from 'react';
import {Link} from 'react-router-dom';

export default function HeaderControl() {
	const [createNewSessionDialog, setCreateNewSessionDialog] = React.useState<React.ComponentProps<
		typeof CreateNewSession
	> | null>(null);
	const [stackMatPickerDialog, setStackMatPickerDialog] = React.useState<React.ComponentProps<
		typeof StackMatPicker
	> | null>(null);

	const me = useMe();
	const context = useTimerContext();
	const {focusMode, eventType, incognito, onToggleIncognito} = context;
	const headerOptions = context.headerOptions || {};
	const isGame = !!headerOptions.exitButton;

	const mobileMode = useGeneral('mobile_mode');
	const shortLandscape = useGeneral('short_landscape');
	const compactInput = mobileMode || (!me && shortLandscape);
	const {manualEntry} = context;
	const inspection = useSettings('inspection');
	const timerType = useSettings('timer_type');

	const fullscreen = useFullscreen();

	function toggleCreateNewSession() {
		setCreateNewSessionDialog({});
	}

	const changeEventType = incognito?.setEventType ?? setEventType;

	function selectTimerType(timerType: AllSettings['timer_type']) {
		setSetting('timer_type', timerType);
	}

	function openStackMat() {
		setStackMatPickerDialog({});
	}

	useTimerHotkeys({
		TOGGLE_INSPECTION_MODE: () => toggleSetting('inspection'),
		TOGGLE_FOCUS_MODE: () => toggleSetting('focus_mode'),
		CHANGE_CUBE_222: () => changeEventType('222'),
		CHANGE_CUBE_333: () => changeEventType('333'),
		CHANGE_CUBE_444: () => changeEventType('444'),
		CHANGE_CUBE_555: () => changeEventType('555'),
		CHANGE_CUBE_666: () => changeEventType('666'),
		CHANGE_CUBE_777: () => changeEventType('777'),
		CHANGE_CUBE_PYRAM: () => changeEventType('pyram'),
		CHANGE_CUBE_MINX: () => changeEventType('minx'),
		CHANGE_CUBE_CLOCK: () => changeEventType('clock'),
		CHANGE_CUBE_SKEWB: () => changeEventType('skewb'),
		CHANGE_CUBE_OTHER: () => changeEventType('other'),
	});

	let manualDisabled = false;
	if (smartCubeSelected(context) || smartTimerSelected()) {
		manualDisabled = true;
	}

	const cubePicker = !focusMode && !headerOptions.hideEventType && (
		<EventPicker
			pickerProps={{openLeft: true, noMargin: true, searchable: !mobileMode}}
			value={eventType ?? ''}
			onChange={(ct) => changeEventType(ct.id)}
		/>
	);

	// Shows which timer modes are on (inspection, manual entry)
	const modeIndicators = !focusMode && (
		<>
			{inspection && !headerOptions.hideInspection && (
				<TooltipProvider>
					<TooltipRoot>
						<TooltipTrigger asChild>
							<span
								tabIndex={0}
								aria-label="Inspection is on"
								className="text-text focus-visible:outline-primary mr-3 inline-flex shrink-0 items-center rounded-sm opacity-40 focus-visible:outline-2 focus-visible:outline-offset-4"
							>
								<MagnifyingGlassPlus className="size-4" aria-hidden="true" />
							</span>
						</TooltipTrigger>
						<TooltipContent side="bottom">Inspection is on</TooltipContent>
					</TooltipRoot>
				</TooltipProvider>
			)}
			{manualEntry && !headerOptions.hideManualEntry && (
				<TooltipProvider>
					<TooltipRoot>
						<TooltipTrigger asChild>
							<span
								tabIndex={0}
								aria-label="Manual entry is on"
								className="text-text focus-visible:outline-primary mr-3 inline-flex shrink-0 items-center rounded-sm opacity-40 focus-visible:outline-2 focus-visible:outline-offset-4"
							>
								<Keyboard className="size-4" aria-hidden="true" />
							</span>
						</TooltipTrigger>
						<TooltipContent side="bottom">Manual entry is on</TooltipContent>
					</TooltipRoot>
				</TooltipProvider>
			)}
		</>
	);

	const smartCubeDisabled = !isSmartCubeEvent(eventType);
	const timerTypeOptions: {
		value: AllSettings['timer_type'];
		text: string;
		mobileText?: string;
		icon: React.ReactElement;
		disabled?: boolean;
	}[] = [
		{value: 'keyboard', text: 'Keyboard', mobileText: 'Touch', icon: <HandPointing />},
		{value: 'stackmat', text: 'StackMat', icon: <Timer />},
		{value: 'smart', text: 'Smart Cube', icon: <Cube />, disabled: smartCubeDisabled},
		{value: 'smarttimer', text: 'Smart Timer', icon: <Bluetooth />},
	];

	function changeTimerType(value: string) {
		if (value === 'stackmat') {
			openStackMat();
		} else {
			selectTimerType(value as AllSettings['timer_type']);
		}
	}

	const showMobileTimerType = compactInput && !headerOptions.hideTimerType;

	const timerTypeDropdown = !focusMode && !headerOptions.hideTimerType && !compactInput && (
		<div className="flex items-center gap-1">
			{!isGame && modeIndicators}
			<SelectField
				label="Timer input type"
				openLeft={isGame}
				value={timerType}
				onValueChange={changeTimerType}
				options={timerTypeOptions.map(({value, text, disabled}) => ({
					value,
					text,
					disabled,
				}))}
			/>
			{timerType === 'stackmat' && (
				<Button variant="secondary" onClick={openStackMat}>
					{'Configure'}
				</Button>
			)}
		</div>
	);

	const sessionSwitcher = me &&
		!incognito &&
		!focusMode &&
		!headerOptions.hideSessionSelector && <SessionSwitcher searchable={!mobileMode} />;

	let timerMenu = (
		<ActionMenu
			noMargin
			openLeft={isGame}
			options={[
				{
					text: 'Full Screen',
					on: fullscreen.active,
					hidden: !fullscreen.enabled,
					onClick: fullscreen.toggle,
					icon: <FrameCorners />,
				},
				{
					text: 'Focus Mode',
					on: focusMode,
					hidden: headerOptions.hideFocus,
					onClick: () => toggleSetting('focus_mode'),
					icon: <CrosshairSimple />,
				},
				{
					text: 'Incognito',
					description:
						'Practice without changing your stats. Solves disappear when you exit or refresh.',
					on: !!incognito,
					hidden: !onToggleIncognito,
					disabled:
						!!context.timeStartedAt ||
						context.inInspection ||
						!!context.spaceTimerStarted,
					onClick: onToggleIncognito,
					icon: <Detective />,
				},
				{
					text: 'Inspection',
					on: inspection,
					hidden: headerOptions.hideInspection,
					onClick: () => toggleSetting('inspection'),
					icon: <MagnifyingGlassPlus />,
				},
				{
					text: 'Manual Entry',
					on: manualEntry,
					hidden: headerOptions.hideManualEntry,
					onClick: () => toggleSetting('manual_entry'),
					icon: <Keyboard />,
					disabled: manualDisabled,
				},
				{
					text: 'New Session',
					hidden: headerOptions.hideNewSession || !me || !!incognito,
					onClick: toggleCreateNewSession,
					icon: <Plus />,
				},
				{
					text: 'Timer input',
					heading: true,
					hidden: !showMobileTimerType,
				},
				...timerTypeOptions.map((option) => ({
					text: option.mobileText ?? option.text,
					icon: option.icon,
					on: timerType === option.value,
					disabled: option.disabled,
					hidden: !showMobileTimerType,
					onClick: () => changeTimerType(option.value),
				})),
				{
					text: 'Configure StackMat',
					icon: <GearSix />,
					hidden: !showMobileTimerType || timerType !== 'stackmat',
					onClick: openStackMat,
				},
			]}
		/>
	);

	if (focusMode) {
		timerMenu = (
			<Button
				variant="ghost"
				onClick={() => toggleSetting('focus_mode')}
				size="icon"
				aria-label="Exit focus mode"
			>
				{isGame ? <CrosshairSimple /> : <X />}
			</Button>
		);
	}

	const showGuestHeader = !me && !focusMode;
	const timerControls = (
		<>
			{compactInput && !isGame && (
				<div className="flex h-9 items-center">{modeIndicators}</div>
			)}
			{timerTypeDropdown}
			{timerMenu}
			{isGame && modeIndicators}
		</>
	);
	const leftControls = (
		<>
			{isGame && timerControls}
			{headerOptions.customHeadersLeft}
			{incognito && (
				<Badge variant="info" size="button" role="status" className="max-[360px]:px-2">
					<Detective weight="fill" aria-hidden />
					Incognito
				</Badge>
			)}
			{sessionSwitcher}
			{cubePicker}
		</>
	);
	const aboutLink = showGuestHeader && !incognito && (
		<Link
			to="/about"
			className="text-text/60 hover:text-text focus-visible:outline-primary rounded-sm px-2 py-1 font-mono text-xs tracking-[0.2em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-4"
		>
			About
		</Link>
	);
	const rightControls = (
		<>
			{!isGame && timerControls}
			{!focusMode && headerOptions?.customHeadersRight}
			{headerOptions.exitButton}
		</>
	);
	const dimControls = !!context.timeStartedAt && !headerOptions.customHeadersLeft;
	const headerClass = clsx(
		'top-0 z-30 transition-opacity duration-200 ease-in-out focus-within:z-[10000]',
		mobileMode ? 'relative shrink-0' : 'absolute',
		{'pointer-events-none opacity-10': dimControls && !isGame},
	);

	return (
		<>
			{showGuestHeader && (
				<GuestHeader
					className={headerClass}
					left={!mobileMode && leftControls}
					center={!mobileMode && aboutLink}
					right={!mobileMode && rightControls}
				/>
			)}
			{(!showGuestHeader || mobileMode) && (
				<div
					className={clsx(
						headerClass,
						'box-border grid w-full grid-cols-3 justify-between p-5',
						{
							'!grid-cols-[auto_minmax(0,1fr)_auto]': !me && mobileMode,
							'!grid-cols-[minmax(0,1fr)_auto_auto]': isGame,
							'px-3':
								(!!headerOptions.customHeadersLeft || !!incognito) && mobileMode,
							'short:p-2.5': !mobileMode,
						},
					)}
				>
					<div
						className={clsx('flex items-center gap-2.5', {
							'flex-wrap pr-2.5': isGame,
							'pointer-events-none opacity-10': isGame && dimControls,
						})}
					>
						{leftControls}
					</div>
					<div className="flex items-center justify-center">{aboutLink}</div>
					<div className="flex items-center justify-end gap-2.5">{rightControls}</div>
				</div>
			)}
			<Dialog
				open={createNewSessionDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setCreateNewSessionDialog(null);
					}
				}}
			>
				{createNewSessionDialog && (
					<DialogContent>
						<CreateNewSession
							{...createNewSessionDialog}
							onComplete={() => {
								setCreateNewSessionDialog((current) =>
									current === createNewSessionDialog ? null : current,
								);
							}}
						/>
					</DialogContent>
				)}
			</Dialog>
			<Dialog
				open={stackMatPickerDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setStackMatPickerDialog(null);
					}
				}}
			>
				{stackMatPickerDialog && (
					<DialogContent>
						<StackMatPicker
							{...stackMatPickerDialog}
							onComplete={() => {
								setStackMatPickerDialog((current) =>
									current === stackMatPickerDialog ? null : current,
								);
							}}
						/>
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}
