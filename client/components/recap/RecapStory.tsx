import './recap.css';
import type {Recap, RecapCommunity, SharedRecap} from '@/types/recap';
import type {RecapMatchStats} from '@/types/stats';
import AvatarImage from '@/components/common/avatar/AvatarImage';
import ChallengeSlide from '@/components/recap/ChallengeSlide';
import RecapConfetti from '@/components/recap/RecapConfetti';
import RecapCube from '@/components/recap/RecapCube';
import {
	CommunitySlide,
	DaysSlide,
	EventsSlide,
	FastestSlide,
	HabitsSlide,
	hasFastest,
	hasProgress,
	MatchesSlide,
	MonthsSlide,
	ProgressSlide,
	SlideProps,
	SolvesSlide,
	SummarySlide,
} from '@/components/recap/RecapSlides';
import {Button} from '@/components/ui/button';
import {getStorageURL} from '@/util/storage';
import {ArrowUpRight, CaretLeft, CaretRight, ShareNetwork, X} from 'phosphor-react';
import React, {
	ComponentType,
	MouseEvent,
	ReactNode,
	TouchEvent,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	WheelEvent,
} from 'react';

const WHEEL_THRESHOLD = 40;
const WHEEL_LOCK_MS = 900;
const SWIPE_THRESHOLD = 50;
const INTERACTIVE = 'button, a, select, input, canvas';

interface Props {
	recap: Recap;
	matches?: RecapMatchStats | null;
	community?: RecapCommunity | null;
	shared?: Pick<SharedRecap, 'username' | 'avatarPath'>;
	paused?: boolean;
	children?: ReactNode;
	onClose: () => void;
	onShare?: () => void;
}

interface Stage {
	id: string;
	component: ComponentType<SlideProps>;
}

export default function RecapStory(props: Props) {
	const {recap, matches, community, shared, paused, children, onClose, onShare} = props;
	const owner = shared ? (shared.username ?? 'A cuber') : undefined;
	const [index, setIndex] = useState(0);
	const wheel = useRef({delta: 0, lockedUntil: 0});
	const touch = useRef<{x: number; y: number} | null>(null);

	const played = matches?.matches_played ?? 0;

	const stages = useMemo(() => {
		const list: (Stage | false)[] = [
			{id: 'solves', component: SolvesSlide},
			{id: 'days', component: DaysSlide},
			{id: 'months', component: MonthsSlide},
			{id: 'events', component: EventsSlide},
			hasProgress(recap) && {id: 'progress', component: ProgressSlide},
			hasFastest(recap) && {id: 'fastest', component: FastestSlide},
			{id: 'habits', component: HabitsSlide},
			played > 0 && {id: 'matches', component: MatchesSlide},
			!!community && {id: 'community', component: CommunitySlide},
			{id: 'summary', component: SummarySlide},
			{id: 'challenge', component: ChallengeSlide},
		];
		return list.filter((stage): stage is Stage => !!stage);
	}, [recap, played, community]);

	const current = Math.min(index, stages.length - 1);
	const stage = stages[current];
	const last = current === stages.length - 1;
	const summaryIndex = stages.findIndex(({id}) => id === 'summary');

	const go = useCallback(
		(step: number) => {
			if (paused) {
				return;
			}
			setIndex((value) =>
				Math.max(0, Math.min(stages.length - 1, Math.min(value, stages.length - 1) + step)),
			);
		},
		[stages.length, paused],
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
		if (event.target instanceof HTMLCanvasElement) return;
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

	const Slide = stage.component;

	return (
		<div className="recap-backdrop">
			<div
				className="recap-story"
				data-stage={stage.id}
				data-shared={shared ? true : undefined}
				onClick={onClick}
				onWheel={onWheel}
				onTouchStart={onTouchStart}
				onTouchEnd={onTouchEnd}
			>
				<header className="recap-header">
					<div className="recap-brand">
						CubeDesk <span>{recap.year}</span>
					</div>
					<div className="recap-steps" role="group" aria-label="Highlights">
						{stages.map(({id}, position) => (
							<button
								key={id}
								type="button"
								aria-label={`Go to highlight ${position + 1} of ${stages.length}`}
								aria-current={position === current ? 'step' : undefined}
								onClick={() => setIndex(position)}
							/>
						))}
					</div>
					<div className="recap-header-actions">
						{onShare && (
							<Button
								variant="ghost"
								size="icon-sm"
								className="recap-icon rounded-full"
								aria-label="Share recap"
								onClick={onShare}
							>
								<ShareNetwork weight="bold" />
							</Button>
						)}
						<Button
							variant="ghost"
							size="icon-sm"
							className="recap-icon rounded-full"
							aria-label="Close recap"
							onClick={onClose}
						>
							<X weight="bold" />
						</Button>
					</div>
				</header>
				<div className="recap-stage">
					{stage.id !== 'challenge' && (
						<RecapCube
							year={recap.year}
							scramble={
								recap.events.find((event) => event.eventType === '333')?.best
									?.scramble
							}
							progress={current / summaryIndex}
						/>
					)}
					<Slide
						key={stage.id}
						recap={recap}
						matches={matches}
						community={community}
						owner={owner}
						onReplay={() => setIndex(0)}
						onChallenge={() => go(1)}
						onShare={onShare}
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
					<div className="flex min-w-0 flex-col items-center gap-2.5">
						{shared?.username && (
							<a
								className="recap-owner"
								href={`/user/${encodeURIComponent(shared.username)}`}
								aria-label={`View ${shared.username}’s profile`}
							>
								<AvatarImage
									tiny
									image={getStorageURL(shared.avatarPath) ?? undefined}
								/>
								<span className="truncate">{shared.username}</span>
								<ArrowUpRight aria-hidden="true" />
							</a>
						)}
						<span className="recap-hint">
							{String(current + 1).padStart(2, '0')} /{' '}
							{String(stages.length).padStart(2, '0')}
						</span>
					</div>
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
				{stage.id === 'summary' && <RecapConfetti />}
				{children}
			</div>
		</div>
	);
}
