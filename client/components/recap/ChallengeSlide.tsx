import type {SlideProps} from '@/components/recap/RecapSlides';
import ChallengeTimer from '@/components/recap/ChallengeTimer';
import RecapConfetti from '@/components/recap/RecapConfetti';
import {Button} from '@/components/ui/button';
import {getDefaultSetting} from '@/db/settings/query';
import {useMe} from '@/util/hooks/useMe';
import {ArrowClockwise, ArrowRight, ShareNetwork} from 'phosphor-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';

const HOLD_MS = getDefaultSetting('freeze_time') * 1000;
const TARGET = 333;
const LIMIT = 9999;

function getFeedback(result: number) {
	if (result === TARGET) return 'Exactly 3.33! You nailed it.';
	const delta = (Math.abs(result - TARGET) / 100).toFixed(2);
	return `${delta}s ${result < TARGET ? 'early' : 'late'}. Try again.`;
}

export default function ChallengeSlide({onReplay, onShare}: SlideProps) {
	const me = useMe();
	const timer = useRef<HTMLButtonElement>(null);
	const [ready, setReady] = useState(false);
	const [start, setStart] = useState<number | null>(null);
	const [result, setResult] = useState<number | null>(null);

	const toggleTimer = useCallback(() => {
		setReady(false);
		const now = performance.now();
		if (start === null) {
			setStart(now);
			setResult(null);
		} else {
			setResult(Math.min(LIMIT, Math.floor((now - start) / 10)));
			setStart(null);
		}
	}, [start]);

	useEffect(() => {
		if (start === null) return;
		const timeout = window.setTimeout(() => {
			setResult(LIMIT);
			setStart(null);
		}, LIMIT * 10);
		return () => window.clearTimeout(timeout);
	}, [start]);

	useEffect(() => {
		timer.current?.focus({preventScroll: true});
	}, []);

	useEffect(() => {
		let heldSince: number | null = null;
		let timeout: number;

		function cancelHold() {
			heldSince = null;
			window.clearTimeout(timeout);
			setReady(false);
		}

		function onKeyDown(event: KeyboardEvent) {
			if (event.code !== 'Space') return;
			if (event.target !== document.body && event.target !== timer.current) return;
			event.preventDefault();
			if (event.repeat || heldSince !== null) return;
			if (start !== null) {
				toggleTimer();
				return;
			}
			heldSince = performance.now();
			timeout = window.setTimeout(() => setReady(true), HOLD_MS);
		}

		function onKeyUp(event: KeyboardEvent) {
			if (event.code !== 'Space' || heldSince === null) return;
			event.preventDefault();
			const held = performance.now() - heldSince;
			cancelHold();
			if (held >= HOLD_MS) toggleTimer();
		}

		window.addEventListener('keydown', onKeyDown);
		window.addEventListener('keyup', onKeyUp);
		window.addEventListener('blur', cancelHold, true);
		return () => {
			window.clearTimeout(timeout);
			window.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('keyup', onKeyUp);
			window.removeEventListener('blur', cancelHold, true);
		};
	}, [start, toggleTimer]);

	function instructions() {
		if (ready) return 'Release Space to start.';
		if (result !== null) return getFeedback(result);
		if (start !== null) return 'Press Space or tap to stop.';
		return (
			<>
				<span className="pointer-coarse:hidden">
					Hold Space until the light turns green, then release.
				</span>
				<span className="hidden pointer-coarse:inline">
					Tap the timer to start, then tap again to stop.
				</span>
			</>
		);
	}

	return (
		<div className="recap-challenge">
			<h2>
				Stop at <span>3.33s</span>
			</h2>
			<p role="status">{instructions()}</p>
			<button
				type="button"
				ref={timer}
				className="recap-timer"
				aria-label={start === null ? 'Start timer' : 'Stop timer'}
				onClick={toggleTimer}
			>
				<ChallengeTimer start={start} result={result} ready={ready} />
			</button>
			<p className="recap-invite">
				{onShare
					? 'Send a friend your recap and see who gets closer.'
					: me
						? 'Ready to try it with a cube?'
						: 'Time your solves, race friends, and get your own recap.'}
			</p>
			<div className="flex items-center justify-center gap-2">
				<Button
					asChild={!onShare}
					onClick={onShare}
					size="lg"
					className="rounded-full bg-[var(--recap-a)] font-semibold text-[#151515] hover:bg-[#ff956e]"
				>
					{onShare ? (
						<>
							<ShareNetwork weight="bold" /> Share recap
						</>
					) : (
						<a href={me ? '/' : '/signup'}>
							{me ? 'Open timer' : 'Join CubeDesk'} <ArrowRight weight="bold" />
						</a>
					)}
				</Button>
				<Button
					variant="ghost"
					size="lg"
					className="recap-pill rounded-full"
					onClick={onReplay}
				>
					<ArrowClockwise /> Replay
				</Button>
			</div>
			{result === TARGET && <RecapConfetti />}
		</div>
	);
}
