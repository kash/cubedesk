import {NAV_LINKS} from '@/components/layout/nav/nav-links';
import {TimerModuleType} from '@/components/timer/@types/enums';
import {useBottomLayoutFits} from '@/components/timer/helpers/useBottomLayoutFits';
import StartInstructions from '@/components/timer/time-display/StartInstructions';
import {
	MOBILE_FONT_SIZE_MULTIPLIER,
	MOBILE_SCRAMBLE_FONT_SIZE_MULTIPLIER,
} from '@/db/settings/update';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useMe} from '@/util/hooks/useMe';
import {useSettings} from '@/util/hooks/useSettings';
import {getStorageURL} from '@/util/storage';
import {getTimeString} from '@/util/time';
import React, {ReactNode, useLayoutEffect, useRef, useState} from 'react';

const MAX_HEIGHT = 560;
const BORDER_WIDTH = 1;
const SAMPLE_TIME = 23.074;
const SAMPLE_SCRAMBLE = "D' R2 B2 R2 U' F2 R2 U' L2 U2 L2 R2 F' D' L D' F' D' F D' R' U";
const CHART_BARS = [38, 52, 44, 63, 57, 71, 49, 66, 80, 58, 74, 62, 86, 69];
const HISTORY_ROWS = [0, 1, 2, 3, 4, 5];
const STAT_BLOCKS = [0, 1, 2, 3, 4, 5, 6];
const STICKERS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const CUBE_FACES = [
	'col-start-2 row-start-1',
	'col-start-1 row-start-2',
	'col-start-2 row-start-2',
	'col-start-3 row-start-2',
	'col-start-4 row-start-2',
	'col-start-2 row-start-3',
];

interface Viewport {
	width: number;
	height: number;
}

export default function TimerPreview({className}: {className?: string}) {
	const frameRef = useRef<HTMLDivElement>(null);
	const [frameWidth, setFrameWidth] = useState(0);
	const [viewport, setViewport] = useState<Viewport | null>(null);

	useLayoutEffect(() => {
		const frame = frameRef.current;
		if (!frame) {
			return;
		}

		const measure = () => {
			setFrameWidth(frame.clientWidth);
			setViewport({width: window.innerWidth, height: window.innerHeight});
		};
		measure();

		const observer = new ResizeObserver(measure);
		observer.observe(frame);
		window.addEventListener('resize', measure);
		return () => {
			observer.disconnect();
			window.removeEventListener('resize', measure);
		};
	}, []);

	let screen: ReactNode = null;
	if (viewport && frameWidth) {
		const scale = Math.min(
			(frameWidth - BORDER_WIDTH * 2) / viewport.width,
			Math.min(MAX_HEIGHT, viewport.height - 60) / viewport.height,
			1,
		);

		screen = (
			<div
				className="border-tmo-background/10 box-content overflow-hidden rounded-xl border"
				style={{width: viewport.width * scale, height: viewport.height * scale}}
			>
				<div
					className="origin-top-left"
					style={{
						width: viewport.width,
						height: viewport.height,
						transform: `scale(${scale})`,
					}}
				>
					<TimerScreen viewport={viewport} />
				</div>
			</div>
		);
	}

	return (
		<div
			ref={frameRef}
			role="img"
			aria-label="Preview of the timer page"
			className={cn('pointer-events-none flex w-full justify-center select-none', className)}
		>
			{screen}
		</div>
	);
}

function TimerScreen({viewport}: {viewport: Viewport}) {
	const me = useMe();
	const mobileMode = useGeneral('mobile_mode');
	const shortLandscape = useGeneral('short_landscape');
	const forceNavCollapsed = useGeneral('force_nav_collapsed');
	const navCollapsed = useSettings('nav_collapsed');
	const inspection = useSettings('inspection');
	const hideMobileTimerFooter = useSettings('hide_mobile_timer_footer');
	const timerFontFamily = useSettings('timer_font_family');
	const timerDecimalPoints = useSettings('timer_decimal_points');
	const timerModules = useSettings('timer_modules');
	const timerModuleCount = useSettings('timer_module_count');
	const savedLayout = useSettings('timer_layout');
	let timeSize = useSettings('timer_time_size');
	let scrambleSize = useSettings('timer_scramble_size');

	const bottomLayout = useBottomLayoutFits(
		savedLayout === 'bottom' && !mobileMode,
		SAMPLE_SCRAMBLE,
	);

	let layout = savedLayout;
	if (layout === 'bottom' && !bottomLayout.fits) {
		layout = 'right';
	}
	if (mobileMode) {
		layout = 'bottom';
		timeSize *= MOBILE_FONT_SIZE_MULTIPLIER;
		scrambleSize *= MOBILE_SCRAMBLE_FONT_SIZE_MULTIPLIER;
	}
	if (shortLandscape) {
		timeSize = Math.min(timeSize, viewport.width * 0.095);
	}

	const short = viewport.height <= 500;
	const sideLayout = layout !== 'bottom';
	const footerHidden = mobileMode && hideMobileTimerFooter;

	const moduleCount = sideLayout ? Math.min(timerModuleCount, 3) : timerModuleCount;
	const modules: TimerModuleType[] = [];
	for (let i = 0; i < moduleCount; i++) {
		const hiddenOnMobile = mobileMode && i > 0;
		const hiddenOnSide =
			sideLayout &&
			((i === 2 && viewport.height <= 850) || (i === 1 && viewport.height <= 600));
		if (!hiddenOnMobile && !hiddenOnSide) {
			modules.push(timerModules[i % timerModules.length]);
		}
	}

	const timeBar = (
		<div
			ref={bottomLayout.mainRef}
			className={cn('relative w-full', {
				'flex items-center justify-center': !sideLayout,
				'grid h-full grid-cols-[minmax(0,1fr)]': sideLayout,
				'grid-rows-[3fr_auto_5fr]': sideLayout && !short,
				'grid-rows-[1fr_auto_1fr]': sideLayout && short,
				'items-center-safe': footerHidden,
			})}
			style={{paddingBottom: footerHidden ? viewport.height * 0.22 : undefined}}
		>
			<div
				ref={bottomLayout.contentRef}
				className={cn('flex w-full flex-col items-center', {'row-start-2': sideLayout})}
			>
				<div className="flex w-full flex-col items-center">
					<div
						className="text-text mb-[5px] flex w-full max-w-[1200px] flex-row items-center justify-center font-['Roboto_Mono',monospace]"
						style={{
							fontSize: scrambleSize + 'px',
							lineHeight: scrambleSize * (mobileMode ? 1.8 : 1.6) + 'px',
						}}
					>
						<div className="timer-text-shadow m-auto box-border w-[calc(100%_-_20px)] min-w-[100px] border-2 border-transparent p-[7px] text-center [font-family:inherit] [font-size:inherit] [line-height:inherit] [overflow-wrap:break-word] whitespace-pre-wrap">
							{SAMPLE_SCRAMBLE}
						</div>
					</div>
					<div className="mt-[5px] flex flex-row gap-2.5">
						{[0, 1, 2, 3].map((i) => (
							<div key={i} className="flex size-9 items-center justify-center">
								<div className="bg-tmo-background/20 size-4 rounded-[5px]" />
							</div>
						))}
					</div>
				</div>
				<div className="relative z-[1] flex w-full flex-col items-center justify-center p-0">
					<h1
						className="text-text timer-text-shadow m-0 mb-2.5 font-['Roboto_Mono',monospace] font-medium"
						style={{
							fontSize: timeSize + 'px',
							fontFamily: timerFontFamily + ', monospace',
						}}
					>
						{getTimeString(SAMPLE_TIME, timerDecimalPoints)}
					</h1>
					{inspection && <StartInstructions>Inspection on</StartInstructions>}
				</div>
			</div>
		</div>
	);

	const footer = (
		<div
			className={cn('relative box-border h-full px-[15px]', {
				'min-h-0 px-0 pb-2.5': sideLayout,
				'flex min-h-0 flex-col': mobileMode,
			})}
		>
			{mobileMode && (
				<div
					className={cn('flex h-9 w-full shrink-0 items-center', {
						'mb-2 justify-between': !footerHidden,
						'justify-center': footerHidden,
					})}
				>
					{!footerHidden && (
						<div className="timer-surface bg-tmo-background/10 h-9 w-24 rounded-md" />
					)}
					<div className="flex size-9 items-center justify-center">
						<div className="bg-tmo-background/20 size-4 rounded-[5px]" />
					</div>
				</div>
			)}
			{!footerHidden && (
				<div
					className={cn(
						'timer-surface bg-module border-tmo-module/10 divide-tmo-module/10 box-border h-[inherit] overflow-hidden rounded-[15px] border',
						{
							'grid auto-rows-[0] grid-cols-[repeat(auto-fit,minmax(300px,1fr))] grid-rows-[auto] divide-x':
								!sideLayout,
							'grid auto-rows-[minmax(0,1fr)] grid-cols-[1fr] divide-y': sideLayout,
							'max-h-[256px] min-h-0 flex-1 grid-rows-[minmax(0,1fr)] rounded':
								mobileMode,
						},
					)}
				>
					{modules.map((moduleType, i) => (
						<div
							key={i}
							className="relative box-border h-full w-full overflow-hidden p-2.5"
						>
							<ModuleSkeleton moduleType={moduleType} />
						</div>
					))}
				</div>
			)}
		</div>
	);

	let gridHeight: number | undefined = viewport.height - 55;
	if (sideLayout && short) {
		gridHeight = viewport.height - 66;
	}
	if (mobileMode) {
		gridHeight = undefined;
	}

	const backgroundPath = me?.timer_background?.storage_path;
	const backgroundUrl = backgroundPath ? getStorageURL(backgroundPath) : null;
	const showNav = !mobileMode;

	return (
		<div
			className={cn('bg-background text-text grid h-full w-full', {
				'grid-cols-[auto_minmax(0,1fr)]': showNav,
				'grid-cols-1 grid-rows-[55px_minmax(0,1fr)]': !showNav,
			})}
		>
			{showNav ? (
				<NavSkeleton collapsed={navCollapsed || forceNavCollapsed} short={short} />
			) : (
				<div className="box-border flex h-[55px] w-full items-center justify-between px-[13px]">
					<div className="bg-tmo-background/10 size-9 rounded-md" />
					<div className="bg-tmo-background/20 size-6 rounded-md" />
					<div className="flex items-center gap-2.5">
						<div className="bg-tmo-background/10 size-9 rounded-full" />
						<div className="bg-tmo-background/10 size-9 rounded-full" />
					</div>
				</div>
			)}
			<div
				className={cn(
					'relative box-border flex min-h-0 min-w-0 flex-col justify-end overflow-hidden pb-2.5',
					{'timer-with-background': !!backgroundUrl},
				)}
			>
				<div
					className={cn('top-0 z-30 box-border grid w-full grid-cols-3 p-5', {
						'relative shrink-0': mobileMode,
						absolute: !mobileMode,
						'p-2.5': short && !mobileMode,
					})}
				>
					<div className="flex flex-row items-center justify-start gap-2.5">
						<div
							className={cn(
								'timer-surface bg-tmo-background/10 h-9 shrink-0 rounded-md',
								{
									'w-[168px]': !mobileMode,
									'w-40': mobileMode,
								},
							)}
						/>
						<div
							className={cn(
								'timer-surface bg-tmo-background/10 h-9 shrink-0 rounded-md',
								{
									'w-[78px]': !mobileMode,
									'w-[68px]': mobileMode,
								},
							)}
						/>
					</div>
					<div />
					<div className="flex flex-row items-start justify-end gap-2.5">
						{!mobileMode && (
							<div className="timer-surface bg-tmo-background/10 h-9 w-[106px] shrink-0 rounded-md" />
						)}
						<div className="bg-tmo-background/10 size-9 shrink-0 rounded-md" />
					</div>
				</div>
				<div
					ref={bottomLayout.gridRef}
					className={cn('z-10 box-border grid w-full gap-[15px]', {
						'grid-rows-[1fr_300px]': !sideLayout && !mobileMode,
						'grid-rows-[minmax(min-content,1fr)_minmax(0,300px)]':
							mobileMode && !footerHidden,
						'grid-rows-[minmax(0,1fr)_50px]': footerHidden,
						'min-h-0 flex-1 grid-cols-[minmax(0,1fr)]': mobileMode,
						'grid-rows-[minmax(0,1fr)] pb-2.5': sideLayout,
						'pt-[21px]': sideLayout && !short,
						'pl-2.5': layout === 'left',
						'px-2.5': layout === 'right',
						'grid-cols-[350px_minmax(0,auto)]': layout === 'left' && !short,
						'grid-cols-[min(350px,40%)_minmax(0,1fr)]': layout === 'left' && short,
						'grid-cols-[minmax(0,auto)_350px]': layout === 'right' && !short,
						'grid-cols-[minmax(0,1fr)_min(350px,40%)]': layout === 'right' && short,
					})}
					style={{height: gridHeight}}
				>
					{layout === 'left' ? footer : timeBar}
					{layout === 'left' ? timeBar : footer}
				</div>
				{backgroundUrl && (
					<img
						alt=""
						src={backgroundUrl}
						className="absolute top-1/2 left-1/2 z-0 h-[calc(100%_+_60px)] w-[calc(100%_+_60px)] max-w-none -translate-x-1/2 -translate-y-1/2 object-cover opacity-70"
					/>
				)}
			</div>
		</div>
	);
}

function NavSkeleton({collapsed, short}: {collapsed: boolean; short: boolean}) {
	return (
		<div
			className={cn(
				'bg-module border-tmo-module/10 box-border flex h-full flex-col justify-between overflow-hidden border-r px-5 pt-5',
				{'w-72': !collapsed, 'w-20': collapsed, 'pt-2.5': short},
			)}
		>
			<div className="flex w-full flex-col">
				<div
					className={cn('mb-2.5 flex w-full items-center', {
						'flex-row justify-between': !collapsed,
						'flex-col justify-center': collapsed,
					})}
				>
					<div
						className={cn('bg-tmo-module/20 shrink-0 rounded-md', {
							'h-6 w-[120px]': !collapsed,
							'mb-5 size-6': collapsed,
						})}
					/>
					<div
						className={cn('flex items-center gap-2.5', {
							'flex-row': !collapsed,
							'flex-col': collapsed,
						})}
					>
						<div className="bg-tmo-module/10 size-9 rounded-full" />
						<div className="bg-tmo-module/10 size-9 rounded-full" />
					</div>
				</div>
				<div className="mt-4">
					{NAV_LINKS.map((link, i) => (
						<div
							key={link.name}
							className={cn('flex w-full flex-row items-center', {
								'h-12': !short,
								'h-10': short,
								'justify-center': collapsed,
							})}
						>
							<div
								className={cn('size-5 shrink-0 rounded-[5px]', {
									'bg-tmo-module/30': i === 0,
									'bg-tmo-module/10': i !== 0,
								})}
							/>
							{!collapsed && (
								<div
									className={cn('ml-4 h-3.5 rounded-[5px]', {
										'bg-tmo-module/30': i === 0,
										'bg-tmo-module/10': i !== 0,
									})}
									style={{width: 18 + link.name.length * 8}}
								/>
							)}
						</div>
					))}
				</div>
			</div>
			<div
				className={cn('flex flex-col items-center', {
					'pb-[30px]': !short,
					'pb-2.5': short,
				})}
			>
				{!collapsed && (
					<>
						<div className="border-tmo-module/10 mb-5 h-16 w-full rounded-xl border" />
						<div className="mb-2.5 grid w-[95%] max-w-[200px] grid-cols-4 gap-[5px]">
							{[0, 1, 2, 3].map((i) => (
								<div key={i} className="flex items-center justify-center p-2">
									<div className="bg-tmo-module/10 size-5 rounded-full" />
								</div>
							))}
						</div>
					</>
				)}
				<div
					className={cn('bg-tmo-module/10 h-10 rounded-md', {
						'w-32': !collapsed,
						'w-10': collapsed,
					})}
				/>
			</div>
		</div>
	);
}

function ModuleSkeleton({moduleType}: {moduleType: TimerModuleType}) {
	switch (moduleType) {
		case TimerModuleType.HISTORY:
			return (
				<div className="flex h-full w-full flex-col">
					{HISTORY_ROWS.map((row) => (
						<div key={row} className="flex h-[38px] shrink-0 items-center gap-6 px-2.5">
							<div className="bg-tmo-module/10 h-3.5 w-5 rounded-[5px]" />
							<div className="bg-tmo-module/20 h-3.5 w-14 rounded-[5px]" />
							<div className="bg-tmo-module/5 ml-auto h-3.5 w-24 rounded-[5px]" />
						</div>
					))}
				</div>
			);
		case TimerModuleType.STATS:
		case TimerModuleType.SESSION_STATS:
			return (
				<div className="grid h-full w-full grid-cols-2 grid-rows-4 gap-1">
					{STAT_BLOCKS.map((block) => (
						<div
							key={block}
							className={cn('bg-tmo-module/5 flex flex-col rounded-md p-2', {
								'row-span-2': block === 0,
							})}
						>
							<div className="bg-tmo-module/10 h-2.5 w-8 rounded-[4px]" />
							<div
								className={cn('bg-tmo-module/20 m-auto rounded-[5px]', {
									'h-7 w-24': block === 0,
									'h-4 w-16': block !== 0,
								})}
							/>
						</div>
					))}
				</div>
			);
		case TimerModuleType.SCRAMBLE:
			return (
				<div className="[container-type:size] flex h-full w-full items-center justify-center">
					<div className="grid aspect-[4/3] w-[min(100cqw,117cqh)] grid-cols-4 grid-rows-3 gap-2">
						{CUBE_FACES.map((face) => (
							<div
								key={face}
								className={cn('grid grid-cols-3 grid-rows-3 gap-0.5', face)}
							>
								{STICKERS.map((sticker) => (
									<div key={sticker} className="bg-tmo-module/15 rounded-[4px]" />
								))}
							</div>
						))}
					</div>
				</div>
			);
		case TimerModuleType.LAST_SOLVE:
			return (
				<div className="flex h-full w-full flex-col items-center justify-center gap-4">
					<div className="bg-tmo-module/20 h-10 w-40 rounded-md" />
					<div className="bg-tmo-module/10 h-3 w-56 rounded-[5px]" />
					<div className="bg-tmo-module/10 h-3 w-40 rounded-[5px]" />
				</div>
			);
		case TimerModuleType.SOLVE_GRAPH:
		case TimerModuleType.TIME_DISTRO:
		case TimerModuleType.CONSISTENCY:
			return (
				<div className="box-border flex h-full w-full items-end gap-1.5 p-2.5">
					{CHART_BARS.map((height, i) => (
						<div
							key={i}
							className="bg-tmo-module/10 min-w-0 flex-1 rounded-t-[4px]"
							style={{height: height + '%'}}
						/>
					))}
				</div>
			);
		case TimerModuleType.ALGORITHM_CASE:
		case TimerModuleType.CHAT:
		case TimerModuleType.NONE:
			return null;
	}
}
