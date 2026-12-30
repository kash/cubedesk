import {smartCubeMismatched, smartCubeSelected} from '@/components/timer/helpers/util';
import SmartScramble from '@/components/timer/time-display/timer-scramble/SmartScramble';
import {useTimerContext} from '@/components/timer/Timer';
import {cn} from '@/util/cn';
import {getTimerStore} from '@/util/store/getTimer';
import {toastError} from '@/util/toast';
import React, {ReactNode, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';

type PictureInPictureWindow = Window & {
	documentPictureInPicture?: {
		requestWindow: (options: {width: number; height: number}) => Promise<Window>;
	};
};

function getScrambleLayout(scramble?: string) {
	const moves = scramble?.trim().split(/\s+/).length ?? 0;
	if (moves >= 70) return {height: moves >= 90 ? 320 : 280, fontSize: 13};
	if (moves >= 30) return {height: 240, fontSize: 14};
	return {height: 210, fontSize: undefined};
}

export function useTimerPictureInPicture() {
	const [pipWindow, setPipWindow] = useState<Window | null>(null);
	const mounted = useRef(false);
	const api =
		typeof window !== 'undefined' && window.top === window
			? (window as PictureInPictureWindow).documentPictureInPicture
			: undefined;

	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
		};
	}, []);

	useEffect(() => () => pipWindow?.close(), [pipWindow]);

	async function toggle() {
		if (!api) return;
		if (pipWindow) {
			setPipWindow(null);
			return;
		}

		try {
			const {height} = getScrambleLayout(getTimerStore('scramble'));
			const next = await api.requestWindow({width: 340, height});
			if (!mounted.current) return next.close();
			next.addEventListener('pagehide', () => setPipWindow(null), {once: true});
			next.document.title = 'CubeDesk Timer';
			next.document.documentElement.style.cssText = document.documentElement.style.cssText;
			for (const style of document.querySelectorAll('style, link[rel="stylesheet"]')) {
				next.document.head.append(style.cloneNode(true));
			}
			setPipWindow(next);
		} catch {
			toastError('Could not open Picture in Picture.');
		}
	}

	return api ? {pipWindow, toggle} : undefined;
}

export default function TimerPictureInPicture({children}: {children: ReactNode}) {
	const context = useTimerContext();
	const pipWindow = context.pictureInPicture?.pipWindow;
	const {scramble, hideScramble, timeStartedAt, smartCubeNeedsSolve} = context;
	const {height, fontSize} = useMemo(() => getScrambleLayout(scramble), [scramble]);
	const previousHeight = useRef(height);

	useEffect(() => {
		const previous = previousHeight.current;
		previousHeight.current = height;
		if (
			!pipWindow ||
			pipWindow.closed ||
			height === previous ||
			pipWindow.innerHeight !== previous ||
			!pipWindow.navigator.userActivation?.isActive
		)
			return;

		pipWindow.resizeBy(0, height - previous);
	}, [height, pipWindow]);

	if (!pipWindow || pipWindow.closed) return null;

	const smart = smartCubeSelected(context);
	let moves: ReactNode = scramble;
	if (smart && !timeStartedAt) {
		if (smartCubeMismatched(context)) moves = 'Switch to the connected puzzle';
		else if (smartCubeNeedsSolve) moves = 'Solve cube to show scramble';
		else if (scramble) moves = <SmartScramble />;
	}

	return createPortal(
		<div
			className={cn(
				'bg-background text-text flex h-dvh w-screen flex-col items-center justify-center text-center select-none',
				fontSize ? 'gap-3 p-3' : 'gap-[8vh] p-[6vmin]',
			)}
		>
			{children}
			{!hideScramble && !timeStartedAt && moves && (
				<div
					className={cn(
						"min-h-0 w-full overflow-y-auto font-['Roboto_Mono',monospace] wrap-anywhere whitespace-pre-wrap",
						fontSize
							? 'leading-[1.45] text-pretty'
							: 'text-[clamp(13px,4.5vw,22px)] leading-relaxed text-balance',
						{'flex flex-wrap justify-center gap-x-[0.6em]': smart},
					)}
					style={{fontSize}}
				>
					{moves}
				</div>
			)}
		</div>,
		pipWindow.document.body,
	);
}
