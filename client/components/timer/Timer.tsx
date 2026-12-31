import {SolveSyncNotice} from '@/components/layout/wrapper/SolveSyncIndicator';
import {TemporarySolvesContext} from '@/components/modules/solve-source';
import {
	TimerCustomModuleOptions,
	TimerProps,
	TimerStore,
} from '@/components/timer/@types/interfaces';
import DiscordPrompt from '@/components/timer/DiscordPrompt';
import TimerFooter from '@/components/timer/footer/TimerFooter';
import HeaderControl from '@/components/timer/header-control/HeaderControl';
import {initTimer} from '@/components/timer/helpers/init';
import {listenForPbEvents} from '@/components/timer/helpers/pb';
import {stopAllTimers} from '@/components/timer/helpers/timers';
import {useBottomLayoutFits} from '@/components/timer/helpers/useBottomLayoutFits';
import {smartCubeSelected, timesOnDevice} from '@/components/timer/helpers/util';
import KeyWatcher from '@/components/timer/key-watcher/KeyWatcher';
import SignupPrompt from '@/components/timer/SignupPrompt';
import SmartCubePanel from '@/components/timer/smart-cube/SmartCubePanel';
import SmartTimer from '@/components/timer/smart-timer/SmartTimer';
import TimeDisplay from '@/components/timer/time-display/TimeDisplay';
import TimerScramble from '@/components/timer/time-display/timer-scramble/TimerScramble';
import {AllSettings, TimerLayoutPosition} from '@/db/settings/query';
import {RootState} from '@/reducers/reducers';
import {Solve} from '@/types/solve';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useMe} from '@/util/hooks/useMe';
import {useSettings} from '@/util/hooks/useSettings';
import {getStorageURL} from '@/util/storage';
import {clsx} from 'clsx';
import React, {
	createContext,
	lazy,
	ReactNode,
	Suspense,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import {shallowEqual, useDispatch, useSelector} from 'react-redux';

const SmartCube = lazy(() => import('@/components/timer/smart-cube/SmartCube'));

export interface ITimerContext extends TimerProps, TimerStore {
	timerType: AllSettings['timer_type'];
	useSpaceWithSmartCube: boolean;
	stopSmartCube: React.RefObject<(() => void) | null>;
	manualEntry: boolean;
	// Where the mobile manual entry numpad is rendered, below the scramble and time
	mobileNumpadSlot?: HTMLDivElement | null;
}

const TimerContext = createContext<ITimerContext | null>(null);

export function useTimerContext(): ITimerContext {
	const ctx = useContext(TimerContext);
	if (!ctx) {
		throw new Error('useTimerContext must be used within TimerContext.Provider');
	}
	return ctx;
}

export interface ITimerFooterContext {
	incognito: boolean;
	discordPrompt?: boolean;
	timerLayout?: TimerLayoutPosition;
	timerCustomFooterModules?: TimerCustomModuleOptions[];
	scramble?: string;
	eventType?: string;
	solvesFilter: Partial<Solve>;
}

const TimerFooterContext = createContext<ITimerFooterContext | null>(null);

export function useTimerFooterContext(): ITimerFooterContext {
	const ctx = useContext(TimerFooterContext);
	if (!ctx) {
		throw new Error('useTimerFooterContext must be used within TimerFooterContext.Provider');
	}
	return ctx;
}

export default function Timer(props: TimerProps) {
	const dispatch = useDispatch();

	const [loading, setLoading] = useState(!props.demoMode);
	const timerStore = useSelector((state: RootState) => state.timer, shallowEqual) as TimerStore;
	const mobileMode = useGeneral('mobile_mode');
	const shortLandscape = useGeneral('short_landscape');
	const eventType = useSettings('event_type');
	const savedFooterHidden = useSettings('hide_mobile_timer_footer');
	const hideMobileTimerFooter = props.mobileFooter?.hidden ?? savedFooterHidden;
	const preferredTimer = useSettings('timer_type');
	const timerType = props.smartCubeOnly ? 'smart' : preferredTimer;
	const useSpaceWithSmartCube =
		useSettings('use_space_with_smart_cube') && timerType === 'smart' && !props.smartCubeOnly;
	const stopSmartCube = useRef<(() => void) | null>(null);
	const focusMode = useSettings('focus_mode');
	const manualEntry =
		useSettings('manual_entry') &&
		timerType !== 'smart' &&
		!props.headerOptions?.hideManualEntry;
	const onSwipe =
		(mobileMode || shortLandscape) && timerType === 'keyboard' && !manualEntry
			? props.onSwipe
			: undefined;
	let timerLayout = props.timerLayout || useSettings('timer_layout');

	const bottomLayout = useBottomLayoutFits(
		!props.customLayout &&
			timerLayout === 'bottom' &&
			!mobileMode &&
			!focusMode &&
			!loading &&
			!timerStore.timeStartedAt,
		timerStore.scramble,
	);

	if (timerLayout === 'bottom' && !bottomLayout.fits && !mobileMode) {
		timerLayout = 'right';
	}

	if (mobileMode) {
		timerLayout = 'bottom';
	}

	const me = useMe();

	// On mobile, manual entry shows a numpad pinned to the bottom in place of the footer
	const mobileManualEntry = mobileMode && manualEntry && !timesOnDevice(timerType);
	const [mobileNumpadSlot, setMobileNumpadSlot] = useState<HTMLDivElement | null>(null);
	const showMobileNav = mobileMode && !!me && !focusMode && !props.incognito && !props.inDialog;

	const activeNumpadSlot = mobileManualEntry ? mobileNumpadSlot : null;

	// All default values from the settings should go here
	const context = useMemo<ITimerContext>(
		() => ({
			eventType,
			focusMode,
			...timerStore,
			...props,
			timerType,
			useSpaceWithSmartCube,
			stopSmartCube,
			onSwipe,
			manualEntry,
			timerLayout,
			mobileNumpadSlot: activeNumpadSlot,
		}),
		[
			eventType,
			focusMode,
			timerStore,
			props,
			timerType,
			useSpaceWithSmartCube,
			onSwipe,
			manualEntry,
			timerLayout,
			activeNumpadSlot,
		],
	);

	const timerStarted = !!context.timeStartedAt;
	const incognito = !!context.incognito;
	const footerContext = useMemo<ITimerFooterContext>(
		() => ({
			incognito,
			discordPrompt: context.discordPrompt,
			timerLayout: context.timerLayout,
			timerCustomFooterModules: context.timerCustomFooterModules,
			scramble: context.scramble,
			eventType: context.eventType,
			solvesFilter: context.solvesFilter,
		}),
		[
			incognito,
			context.discordPrompt,
			context.timerLayout,
			context.timerCustomFooterModules,
			context.scramble,
			context.eventType,
			context.solvesFilter,
		],
	);

	// Event listeners for single and AVG PBs
	listenForPbEvents(context);

	const {inDialog, demoMode, compact} = context;

	// Initiating timer stuff
	useEffect(() => {
		if (!compact) toggleHtmlOverflow('hidden');
		void initTimer({inDialog, demoMode});

		setLoading(false);

		// Go back to the default settings when user leaves page
		return () => {
			stopAllTimers();
			dispatch({
				type: 'RESET_TIMER_PARAMS',
			});
			if (!compact) toggleHtmlOverflow('unset');
		};
	}, [dispatch, inDialog, demoMode, compact]);

	function toggleHtmlOverflow(value: string) {
		const html = document.querySelector('html');

		if (html) {
			html.style.overflow = value;
		}
	}

	const isSmart = props.deviceSetup
		? props.deviceSetup.input === 'smart'
		: smartCubeSelected(context);
	const isSmartTimer = (props.deviceSetup?.input ?? timerType) === 'smarttimer';
	let smartDevicePanel: ReactNode = null;
	if (isSmart) {
		smartDevicePanel = (
			<Suspense fallback={<SmartCubePanel />}>
				<SmartCube />
			</Suspense>
		);
	} else if (isSmartTimer) {
		smartDevicePanel = <SmartTimer />;
	}

	if (loading) {
		return null;
	}

	if (compact) {
		return (
			<TimerContext.Provider value={context}>
				<KeyWatcher>
					<div
						data-timer-main
						className="touch-none select-none [-webkit-touch-callout:none]"
					>
						{props.children}
						<div className="flex flex-col items-center justify-center sm:flex-row">
							<TimeDisplay />
							{smartDevicePanel}
						</div>
					</div>
				</KeyWatcher>
			</TimerContext.Provider>
		);
	}

	const sideLayout = timerLayout === 'left' || timerLayout === 'right';
	const sideBySide = sideLayout && !context.focusMode;
	const notification = !timerStarted && context.notification;
	const mainClass = clsx(
		'relative w-full select-none',
		onSwipe && !context.editScramble && 'touch-none',
		mobileMode && 'select-none [-webkit-touch-callout:none] [-webkit-user-select:none]',
		{
			'flex items-center justify-center': !sideBySide,
			'short:grid-rows-[1fr_auto_1fr] grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[3fr_auto_5fr]':
				sideBySide,
			'short:!h-full !h-[calc(100vh_-_70px)]': sideLayout && context.focusMode,
			// When there's lots of room on mobile, sit a bit above center so the gap under the header isn't so big
			'items-center-safe pb-[22vh]':
				mobileMode && !mobileManualEntry && (context.focusMode || hideMobileTimerFooter),
		},
	);
	const mainCenterClass = clsx('flex w-full flex-col items-center', {
		'self-stretch after:flex-1': mobileMode && notification,
		'row-start-2': sideBySide,
		'short:mt-0 -mt-[15vh]': sideLayout && context.focusMode,
		'-mt-[10vh]': context.focusMode && !mobileMode,
		'[view-transition-name:timer-main]': mobileMode,
	});
	const deviceOnly = props.smartCubeOnly && props.hideTime;
	const mainTimeClass = clsx({
		'w-full': props.customLayout && manualEntry && !isSmart && !isSmartTimer,
		'@container flex w-[95%] max-w-[580px] flex-row items-center justify-between':
			(isSmart || isSmartTimer) && !mobileMode,
		'flex w-full flex-col items-center gap-2': (isSmart || isSmartTimer) && mobileMode,
	});

	const display = (
		<div className={deviceOnly ? 'flex w-full justify-center' : mainTimeClass}>
			{!deviceOnly && <TimeDisplay />}
			{smartDevicePanel}
		</div>
	);

	const CustomLayout = props.customLayout;
	if (CustomLayout) {
		return (
			<TimerContext.Provider value={context}>
				<KeyWatcher>
					<div className="flex min-h-full flex-col">
						<CustomLayout>
							{display}
							{props.children}
						</CustomLayout>
						{mobileManualEntry && <div className="pb-4" ref={setMobileNumpadSlot} />}
					</div>
				</KeyWatcher>
			</TimerContext.Provider>
		);
	}

	const timeBar = (
		<div ref={bottomLayout.mainRef} data-timer-main className={mainClass}>
			<div ref={bottomLayout.contentRef} className={mainCenterClass}>
				{notification && (
					<div className={clsx('flex w-full items-end', mobileMode ? 'flex-1' : 'h-0')}>
						{notification}
					</div>
				)}
				<TimerScramble />
				{display}
			</div>
		</div>
	);

	const footer = (
		<TemporarySolvesContext.Provider value={context.incognito}>
			<TimerFooter
				key={incognito ? 'incognito' : 'regular'}
				timerStarted={timerStarted}
				mobileFooter={props.mobileFooter}
			/>
		</TemporarySolvesContext.Provider>
	);
	let body = (
		<>
			{timerLayout === 'left' ? footer : timeBar}
			{timerLayout === 'left' ? timeBar : footer}
		</>
	);

	if (mobileManualEntry) {
		body = (
			<>
				{timeBar}
				<div>
					{!incognito && <SignupPrompt solvesFilter={context.solvesFilter} />}
					{incognito && !context.focusMode && <SolveSyncNotice incognito />}
					<div ref={setMobileNumpadSlot} />
				</div>
			</>
		);
	} else if (context.focusMode) {
		body = timeBar;
	}

	let background: ReactNode = null;
	const backgroundPath = me?.timer_background?.storage_path;

	if (backgroundPath) {
		const backgroundUrl = getStorageURL(backgroundPath);
		background = (
			<img
				alt="Timer background"
				src={backgroundUrl ?? undefined}
				className="absolute top-1/2 left-1/2 z-0 h-[calc(100%_+_60px)] w-[calc(100%_+_60px)] -translate-x-1/2 -translate-y-1/2 object-cover opacity-70"
			/>
		);
	}

	return (
		<div
			className={clsx(
				'text-text relative mx-auto box-border flex flex-col justify-end pb-[calc(10px_+_env(safe-area-inset-bottom))]',
				{'timer-with-background': !!backgroundPath},
				props.onToggleIncognito && 'bg-background',
				incognito && 'overflow-hidden rounded-[20px] border-white max-sm:rounded-2xl',
				incognito &&
					(mobileMode || shortLandscape ? 'border-[6px] max-sm:border-4' : 'border-8'),
				showMobileNav
					? 'h-[calc(100vh_-_55px)] supports-[height:100dvh]:h-[calc(100dvh_-_55px)]'
					: 'h-screen supports-[height:100dvh]:h-dvh',
			)}
		>
			<TimerContext.Provider value={context}>
				<TimerFooterContext.Provider value={footerContext}>
					<KeyWatcher>
						{!context.headerOptions?.hide && <HeaderControl />}
						<div
							ref={bottomLayout.gridRef}
							className={clsx(
								'z-10 box-border grid w-full gap-[15px]',
								incognito ? 'h-[calc(100%_-_45px)]' : 'h-[calc(100vh_-_55px)]',
								context.focusMode && !mobileMode
									? '!grid-cols-[1fr] !grid-rows-none'
									: mobileManualEntry
										? '!grid-cols-[1fr] !grid-rows-[minmax(0,1fr)_auto]'
										: context.focusMode
											? '!grid-cols-[1fr] !grid-rows-[minmax(0,1fr)]'
											: timerLayout === 'left'
												? 'short:!grid-cols-[min(350px,40%)_minmax(0,1fr)] !grid-cols-[350px_minmax(0,auto)] grid-rows-[minmax(0,1fr)] !px-0 !pb-2.5 !pl-2.5'
												: timerLayout === 'right'
													? 'short:grid-cols-[minmax(0,1fr)_min(350px,40%)] grid-cols-[minmax(0,auto)_350px] grid-rows-[minmax(0,1fr)] !px-2.5 !pb-2.5'
													: hideMobileTimerFooter && mobileMode
														? 'grid-rows-[minmax(0,1fr)_50px]'
														: mobileMode
															? 'grid-rows-[minmax(min-content,1fr)_minmax(0,300px)]'
															: 'grid-rows-[1fr_300px]',
								timerStarted && mobileMode && '!grid-cols-[1fr]',
								{
									// Fill the space below the header instead of a fixed viewport height
									'!h-auto min-h-0 flex-1 grid-cols-[minmax(0,1fr)]': mobileMode,
									'short:h-[calc(100dvh_-_66px)]': sideLayout,
									'short:pt-0 pt-[21px]': sideBySide,
								},
							)}
						>
							{body}
						</div>
					</KeyWatcher>
				</TimerFooterContext.Provider>
			</TimerContext.Provider>
			{background}
			{(sideLayout || context.focusMode) && (
				<div className="absolute bottom-[calc(4px_+_env(safe-area-inset-bottom))] left-0 z-20 w-full">
					{!mobileManualEntry && !incognito && (
						<SignupPrompt solvesFilter={context.solvesFilter} />
					)}
					<SolveSyncNotice incognito={incognito} />
					{context.discordPrompt && sideLayout && (
						<div
							className={cn({
								'short:pr-[min(350px,40%)] pr-[350px]': timerLayout === 'right',
								'short:pl-[min(350px,40%)] pl-[350px]': timerLayout === 'left',
							})}
						>
							<DiscordPrompt />
						</div>
					)}
				</div>
			)}
		</div>
	);
}
