import './recap.css';
import {
	DaysSlide,
	EventsSlide,
	FastestSlide,
	HabitsSlide,
	hasFastest,
	hasProgress,
	IntroSlide,
	MatchesSlide,
	MonthsSlide,
	ProgressSlide,
	SlideProps,
	SolvesSlide,
	SummarySlide,
} from '@/components/recap/RecapSlides';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogDescription, DialogTitle} from '@/components/ui/dialog';
import {getRecap} from '@/db/solves/stats/recap';
import {api} from '@/util/api';
import {cn} from '@/util/cn';
import {useMe} from '@/util/hooks/useMe';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {CaretLeft, CaretRight, X} from 'phosphor-react';
import React, {
	ComponentType,
	CSSProperties,
	MouseEvent,
	TouchEvent,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	WheelEvent,
} from 'react';

const PALETTES = [
	['#23c586', '#4da3ff'],
	['#4da3ff', '#a78bfa'],
	['#2ee59d', '#ffd500'],
	['#ff9f43', '#ff5a4f'],
	['#a78bfa', '#ff6fb1'],
	['#2ee59d', '#4da3ff'],
	['#ffd500', '#ff9f43'],
	['#4da3ff', '#2ee59d'],
	['#ff5a4f', '#a78bfa'],
	['#23c586', '#ffd500'],
];
const WHEEL_THRESHOLD = 40;
const WHEEL_LOCK_MS = 700;
const SWIPE_THRESHOLD = 50;
const INTERACTIVE = 'button, a, select, input';

interface Props {
	years: number[];
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

interface Stage {
	id: string;
	component: ComponentType<SlideProps>;
}

export default function RecapDialog({years, open, onOpenChange}: Props) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				fullSize
				noPadding
				hideCloseButton
				closeOnEscape
				className="recap-dialog border-0 bg-transparent shadow-none"
			>
				<RecapStory years={years} onClose={() => onOpenChange(false)} />
			</DialogContent>
		</Dialog>
	);
}

function RecapStory({years, onClose}: {years: number[]; onClose: () => void}) {
	const me = useMe();
	const solveUpdate = useSolveDb();
	const [year, setYear] = useState(years[0]);
	const [index, setIndex] = useState(0);
	const [direction, setDirection] = useState<'next' | 'prev'>('next');
	const wheel = useRef({delta: 0, lockedUntil: 0});
	const touch = useRef<{x: number; y: number} | null>(null);

	// eslint-disable-next-line react-hooks/exhaustive-deps
	const recap = useMemo(() => getRecap(year), [year, solveUpdate]);
	const matches = api.stats.recap.useQuery({from: recap.start, to: recap.end}, {enabled: !!me});
	const played = matches.data?.matches_played ?? 0;

	const stages = useMemo(() => {
		const list: (Stage | false)[] = [
			{id: 'intro', component: IntroSlide},
			{id: 'solves', component: SolvesSlide},
			{id: 'days', component: DaysSlide},
			{id: 'months', component: MonthsSlide},
			{id: 'events', component: EventsSlide},
			hasProgress(recap) && {id: 'progress', component: ProgressSlide},
			hasFastest(recap) && {id: 'fastest', component: FastestSlide},
			{id: 'habits', component: HabitsSlide},
			played > 0 && {id: 'matches', component: MatchesSlide},
			{id: 'summary', component: SummarySlide},
		];
		return list.filter((stage): stage is Stage => !!stage);
	}, [recap, played]);

	const current = Math.min(index, stages.length - 1);
	const stage = stages[current];
	const last = current === stages.length - 1;

	const go = useCallback(
		(step: number) => {
			setDirection(step > 0 ? 'next' : 'prev');
			setIndex((value) =>
				Math.max(0, Math.min(stages.length - 1, Math.min(value, stages.length - 1) + step)),
			);
		},
		[stages.length],
	);

	useEffect(() => {
		function onKeyDown(event: KeyboardEvent) {
			const onControl = event.target instanceof Element && event.target.closest(INTERACTIVE);
			if (
				event.key === 'ArrowRight' ||
				event.key === 'ArrowDown' ||
				event.key === 'PageDown'
			) {
				event.preventDefault();
				go(1);
			} else if (
				event.key === 'ArrowLeft' ||
				event.key === 'ArrowUp' ||
				event.key === 'PageUp'
			) {
				event.preventDefault();
				go(-1);
			} else if ((event.key === ' ' || event.key === 'Enter') && !onControl) {
				event.preventDefault();
				go(1);
			}
		}

		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [go]);

	useEffect(() => {
		if (!last || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}

		let cancelled = false;
		import('canvas-confetti').then(({default: confetti}) => {
			if (cancelled) {
				return;
			}
			const options = {
				particleCount: 70,
				spread: 75,
				startVelocity: 48,
				zIndex: 2000000,
				colors: ['#23c586', '#4da3ff', '#ffd500', '#ff5a4f', '#ffffff'],
			};
			confetti({...options, angle: 60, origin: {x: 0.1, y: 0.75}});
			confetti({...options, angle: 120, origin: {x: 0.9, y: 0.75}});
		});

		return () => {
			cancelled = true;
		};
	}, [last, year]);

	function onWheel(event: WheelEvent) {
		const now = Date.now();
		const state = wheel.current;
		if (now < state.lockedUntil) {
			return;
		}

		const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
		state.delta += delta;
		if (Math.abs(state.delta) >= WHEEL_THRESHOLD) {
			go(state.delta > 0 ? 1 : -1);
			state.delta = 0;
			state.lockedUntil = now + WHEEL_LOCK_MS;
		}
	}

	function onTouchStart(event: TouchEvent) {
		touch.current = {x: event.touches[0].clientX, y: event.touches[0].clientY};
	}

	function onTouchEnd(event: TouchEvent) {
		const start = touch.current;
		touch.current = null;
		if (!start) {
			return;
		}

		const dx = event.changedTouches[0].clientX - start.x;
		const dy = event.changedTouches[0].clientY - start.y;
		const distance = Math.abs(dx) > Math.abs(dy) ? dx : dy;
		if (Math.abs(distance) >= SWIPE_THRESHOLD) {
			go(distance < 0 ? 1 : -1);
		}
	}

	function onClick(event: MouseEvent<HTMLDivElement>) {
		if (event.target instanceof Element && event.target.closest(INTERACTIVE)) {
			return;
		}

		const rect = event.currentTarget.getBoundingClientRect();
		go(event.clientX - rect.left < rect.width * 0.3 ? -1 : 1);
	}

	function changeYear(value: number) {
		setYear(value);
		setIndex(0);
	}

	const palette = PALETTES[current % PALETTES.length];
	const Slide = stage.component;

	return (
		<div className="recap-backdrop">
			<div
				className="recap-story"
				style={{'--recap-a': palette[0], '--recap-b': palette[1]} as CSSProperties}
				onClick={onClick}
				onWheel={onWheel}
				onTouchStart={onTouchStart}
				onTouchEnd={onTouchEnd}
			>
				<DialogTitle className="sr-only">{year} recap</DialogTitle>
				<DialogDescription className="sr-only">
					Your year in cubing, one highlight at a time. Use the arrow keys to move between
					highlights.
				</DialogDescription>
				<span className="recap-blob recap-blob-a" aria-hidden="true" />
				<span className="recap-blob recap-blob-b" aria-hidden="true" />
				<span className="recap-grid" aria-hidden="true" />
				<header className="recap-header">
					<ol
						className="recap-steps"
						aria-label={`Highlight ${current + 1} of ${stages.length}`}
					>
						{stages.map((item, position) => (
							<li
								key={item.id}
								className={cn({
									'recap-steps-done': position < current,
									'recap-steps-current': position === current,
								})}
							/>
						))}
					</ol>
					<Button
						variant="ghost"
						size="icon-sm"
						className="recap-icon rounded-full"
						aria-label="Close recap"
						onClick={onClose}
					>
						<X weight="bold" />
					</Button>
				</header>
				<div
					key={`${year}-${stage.id}`}
					className="recap-stage"
					data-direction={direction}
					aria-live="polite"
				>
					<Slide
						recap={recap}
						matches={matches.data}
						years={years}
						onYearChange={changeYear}
						onReplay={() => {
							setDirection('prev');
							setIndex(0);
						}}
						onClose={onClose}
					/>
				</div>
				<footer className="recap-footer">
					<Button
						variant="ghost"
						size="icon"
						className="recap-icon rounded-full"
						aria-label="Previous highlight"
						disabled={current === 0}
						onClick={() => go(-1)}
					>
						<CaretLeft weight="bold" />
					</Button>
					<span className="recap-hint">
						{current === 0
							? 'Click, scroll or swipe to continue'
							: `${current + 1} / ${stages.length}`}
					</span>
					<Button
						variant="ghost"
						size="icon"
						className="recap-icon rounded-full"
						aria-label="Next highlight"
						disabled={last}
						onClick={() => go(1)}
					>
						<CaretRight weight="bold" />
					</Button>
				</footer>
			</div>
		</div>
	);
}
