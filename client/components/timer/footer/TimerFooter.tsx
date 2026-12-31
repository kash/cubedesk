import {SolveSyncNotice} from '@/components/layout/wrapper/SolveSyncIndicator';
import {TimerProps} from '@/components/timer/@types/interfaces';
import DiscordPrompt from '@/components/timer/DiscordPrompt';
import TimerModule from '@/components/timer/footer/TimerModule';
import SignupPrompt from '@/components/timer/SignupPrompt';
import {useTimerFooterContext} from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {setSetting} from '@/db/settings/update';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useSettings} from '@/util/hooks/useSettings';
import {CaretDown, CaretUp} from 'phosphor-react';
import React, {ReactNode} from 'react';
import {flushSync} from 'react-dom';

export default React.memo(TimerFooter);

interface Props {
	timerStarted: boolean;
	mobileFooter?: TimerProps['mobileFooter'];
}

function TimerFooter({timerStarted, mobileFooter}: Props) {
	const context = useTimerFooterContext();
	const {timerLayout} = context;

	// Fetch modules from settings or set defaults (if not set)
	const mobileMode = useGeneral('mobile_mode');
	const savedFooterHidden = useSettings('hide_mobile_timer_footer');
	const hideMobileTimerFooter = mobileFooter?.hidden ?? savedFooterHidden;

	const customModules = context.timerCustomFooterModules;
	const timerModules = useSettings('timer_modules');
	const timerModuleCount = useSettings('timer_module_count');

	function toggleMobileHideButton() {
		const toggle =
			mobileFooter?.onToggle ??
			(() => setSetting('hide_mobile_timer_footer', !hideMobileTimerFooter));
		if (
			typeof document.startViewTransition !== 'function' ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		) {
			toggle();
			return;
		}
		document.startViewTransition(() => flushSync(toggle));
	}

	let mobileHideButton: ReactNode = null;
	if (mobileMode && hideMobileTimerFooter) {
		mobileHideButton = (
			<div className="flex h-9 w-full items-center justify-center">
				<Button
					variant="ghost"
					size="icon"
					className="text-text/70 hover:text-text hover:bg-transparent"
					onClick={toggleMobileHideButton}
					aria-label="Show footer"
					title="Show footer"
				>
					<CaretUp size={24} />
				</Button>
			</div>
		);
	} else if (mobileMode) {
		mobileHideButton = (
			<div className="mb-2 flex h-9 w-full shrink-0 items-center justify-end">
				<Button
					variant="ghost"
					size="icon"
					className="text-text/70 hover:text-text hover:bg-transparent"
					onClick={toggleMobileHideButton}
					aria-label="Hide footer"
					title="Hide footer"
				>
					<CaretDown size={24} />
				</Button>
			</div>
		);
	}

	const mobileFooterOpen = mobileMode && !hideMobileTimerFooter;
	const sideLayout = timerLayout === 'left' || timerLayout === 'right';

	const modules: ReactNode[] = [];
	if (customModules && customModules?.length) {
		for (let i = 0; i < customModules.length; i++) {
			const customModule = customModules[i];
			const moduleType = customModule.moduleType;

			modules.push(
				<TimerModule key={`${i}-${moduleType}`} index={i} customOptions={customModule} />,
			);
		}
	} else {
		const moduleCount = sideLayout ? Math.min(timerModuleCount, 3) : timerModuleCount;
		for (let i = 0; i < moduleCount; i++) {
			const moduleType = timerModules[i % timerModules.length];
			modules.push(
				<TimerModule key={`${i}-${moduleType}`} index={i} moduleType={moduleType} />,
			);
		}
	}

	let body: ReactNode = (
		<div
			className={cn(
				'timer-surface bg-module border-tmo-module/10 divide-tmo-module/10 box-border h-[inherit] overflow-hidden rounded-[15px] border',
				{
					'grid auto-rows-[0] grid-cols-[repeat(auto-fit,minmax(300px,1fr))] grid-rows-[auto] divide-x':
						timerLayout === 'bottom',
					// Implicit rows so the column splits evenly between the modules actually shown
					// (TimerModule hides the 2nd/3rd on short screens)
					'grid auto-rows-[minmax(0,1fr)] grid-cols-[1fr] divide-y': sideLayout,
					'max-h-[256px] min-h-0 flex-1 grid-rows-[minmax(0,1fr)] divide-x-0 divide-y-0 overflow-visible rounded [view-transition-name:timer-footer]':
						mobileMode,
				},
			)}
		>
			{modules}
		</div>
	);
	if (mobileMode && hideMobileTimerFooter) {
		body = null;
	}

	return (
		<div
			className={cn('relative box-border h-full px-[15px] pt-0 pb-0', {
				'min-h-0 px-0 pb-2.5': sideLayout,
				'flex min-h-0 flex-col': mobileMode,
				'pointer-events-none opacity-10': timerStarted,
			})}
		>
			{timerLayout === 'bottom' && (
				<div className="absolute bottom-[calc(100%+16px)] left-0 w-full px-4">
					{!context.incognito && <SignupPrompt solvesFilter={context.solvesFilter} />}
					<SolveSyncNotice incognito={context.incognito} />
					{context.discordPrompt && !mobileFooterOpen && (
						<div className="-mb-4">
							<DiscordPrompt />
						</div>
					)}
				</div>
			)}
			{mobileHideButton}
			{body}
			{context.discordPrompt && mobileFooterOpen && (
				<div className="pointer-events-none absolute inset-x-0 bottom-0 z-10">
					<DiscordPrompt />
				</div>
			)}
		</div>
	);
}
