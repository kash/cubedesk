import type {TimerSwipe} from '@/components/timer/@types/interfaces';
import {
	endTimer,
	resetTimerParams,
	startInspection,
	startTimer,
} from '@/components/timer/helpers/events';
import {setTimerParam, setTimerParams} from '@/components/timer/helpers/params';
import {
	clearInspectionTimers,
	getTimer,
	INSPECTION_GRACE_PERIOD_TIMEOUT,
	setTimer,
	START_TIMEOUT,
	stopTimer,
} from '@/components/timer/helpers/timers';
import {smartCubeSelected} from '@/components/timer/helpers/util';
import {useTimerContext} from '@/components/timer/Timer';
import {useDialogBlocked} from '@/components/ui/dialog';
import {isPopupOpen} from '@/components/ui/popup';
import {getSettings} from '@/db/settings/query';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useDocumentListener, useElementListener, useWindowListener} from '@/util/hooks/useListener';
import {useSettings} from '@/util/hooks/useSettings';
import {useTimerHotkeys} from '@/util/timer/hotkeys';
import React, {ReactNode, useEffect, useRef} from 'react';

interface Props {
	children: ReactNode;
}

interface TimerTouch {
	start: Touch;
	startedAt: number;
	holding: boolean;
	canSwipe: boolean;
}

const SWIPE_DISTANCE = 48;
const DELETE_DISTANCE = 80;
const SWIPE_TIMEOUT = 500;

function getSwipeAction(dx: number, dy: number): TimerSwipe | null {
	if (Math.hypot(dx, dy) < SWIPE_DISTANCE) return null;
	if (Math.abs(dx) > 2 * Math.abs(dy)) return dx < 0 ? 'previous' : 'next';
	if (Math.abs(dy) > 2 * Math.abs(dx)) {
		if (dy < 0) return 'plusTwo';
		return dy >= DELETE_DISTANCE ? 'delete' : null;
	}
	if (dy < 0) return dx < 0 ? 'dnf' : 'clear';
	return null;
}

export default function KeyWatcher(props: Props) {
	const pointerInteraction = useRef(false);
	const capturedSpace = useRef(false);
	const activeTouch = useRef<TimerTouch | null>(null);
	const context = useTimerContext();
	const {
		eventType,
		disabled,
		timerDisabled,
		editScramble,
		timeStartedAt,
		inInspection,
		spaceTimerStarted,
		startEnabled,
		onSwipe,
	} = context;

	const dialogBlocked = useDialogBlocked();

	useTimerHotkeys({
		RESET_INSPECTION: () => {
			if (dialogBlocked || isPopupOpen()) return;
			clearInspectionTimers(true, true);
		},
	});
	const {timerType, useSpaceWithSmartCube, smartCanStart} = context;
	const cubeBlocksInput =
		smartCubeSelected(context) && (!useSpaceWithSmartCube || (!smartCanStart && !timeStartedAt));
	const stackMatOn = timerType === 'stackmat';
	const smartTimerOn = timerType === 'smarttimer';
	const inspection = useSettings('inspection');
	const {manualEntry} = context;
	const pipWindow = context.pictureInPicture?.pipWindow;

	useWindowListener('keyup', keyupSpace);
	useWindowListener('keydown', keydownSpace);
	useDocumentListener('keyup', escapePressed);
	useElementListener(pipWindow, 'keydown', keydownSpace);
	useElementListener(pipWindow, 'keyup', keyupSpace);
	useElementListener(pipWindow, 'keyup', escapePressed);
	useElementListener(pipWindow, 'blur', () => {
		if (spaceTimerStarted && (timerType === 'keyboard' || useSpaceWithSmartCube)) clearHold();
	});
	useWindowListener('touchstart', touchStart);
	useWindowListener('touchmove', touchMove);
	useWindowListener('touchend', touchEnd);
	useWindowListener('touchcancel', cancelTouch);
	useWindowListener('blur', cancelTouch);

	useEffect(() => {
		setTimerParam('startEnabled', true);
	}, []);

	useEffect(() => {
		if (!cubeBlocksInput) return;
		if (spaceTimerStarted) clearHold();
		if (inInspection) clearInspectionTimers(true, true);
	}, [cubeBlocksInput, inInspection, spaceTimerStarted]);

	function touchStart(e: TouchEvent) {
		if (e.touches.length !== 1) return cancelTouch();
		if (
			!(e.target instanceof Element) ||
			!e.target.closest('[data-timer-main]') ||
			e.target.closest(
				'button, a, input, select, textarea:enabled, [contenteditable], [data-popup-content]',
			)
		)
			return;

		const canSwipe = !!onSwipe && !timeStartedAt && !inInspection && !spaceTimerStarted;
		const onScramble = !!e.target.closest('textarea:disabled');
		if (onScramble) {
			if (!canSwipe || !canUseTimer()) return;
		} else if (!keydownSpace(e, true)) return;

		activeTouch.current = {
			start: e.touches[0],
			startedAt: e.timeStamp,
			holding: !onScramble,
			canSwipe,
		};
	}

	function cancelTouch() {
		if (activeTouch.current?.holding) clearHold();
		activeTouch.current = null;
	}

	function touchMove(e: TouchEvent) {
		const touch = activeTouch.current;
		if (!touch?.holding || !touch.canSwipe || !onSwipe) return;
		const current = e.changedTouches[0];
		const dx = current.clientX - touch.start.clientX;
		const dy = current.clientY - touch.start.clientY;
		if (Math.hypot(dx, dy) >= SWIPE_DISTANCE) {
			touch.holding = false;
			clearHold();
		}
	}

	function touchEnd(e: TouchEvent) {
		const touch = activeTouch.current;
		if (!touch) return;
		const end = e.changedTouches[0];
		if (e.touches.length || end.identifier !== touch.start.identifier || !canUseTimer()) {
			return cancelTouch();
		}

		touchMove(e);
		activeTouch.current = null;
		if (touch.holding) return keyupSpace(e, true);
		if (
			!touch.canSwipe ||
			!onSwipe ||
			timeStartedAt ||
			inInspection ||
			e.timeStamp - touch.startedAt > SWIPE_TIMEOUT
		)
			return;

		const action = getSwipeAction(
			end.clientX - touch.start.clientX,
			end.clientY - touch.start.clientY,
		);
		if (action) onSwipe(action, context);
	}

	function canUseTimer() {
		return (
			!isPopupOpen() &&
			!dialogBlocked &&
			!smartTimerOn &&
			startEnabled &&
			!timerDisabled &&
			!disabled &&
			!editScramble &&
			!cubeBlocksInput &&
			!!getEventTypeInfoById(eventType ?? '')
		);
	}

	function keydownSpace(e, touch = false, allowButton = false) {
		const freezeTime = getSettings().freeze_time;

		if (e.key === 'Escape' || !canUseTimer()) return;
		if (
			!touch &&
			e.target instanceof Element &&
			e.target.closest(
				allowButton
					? 'input, select, textarea, [contenteditable], [data-popup-content]'
					: 'button, input, select, textarea, [contenteditable], [data-popup-content]',
			)
		)
			return;

		if (timeStartedAt) {
			if (!touch) e.preventDefault();
			if (useSpaceWithSmartCube && context.stopSmartCube.current) {
				context.stopSmartCube.current();
			} else {
				endTimer(context);
			}

			if (inspection) {
				setTimer(
					INSPECTION_GRACE_PERIOD_TIMEOUT,
					setTimeout(() => {
						stopTimer(INSPECTION_GRACE_PERIOD_TIMEOUT);
					}, 250),
				);
			}

			return;
		}

		// 32 is for space
		if ((e.keyCode !== 32 && !touch) || manualEntry) {
			return;
		}
		if ((!inspection && stackMatOn) || (stackMatOn && inspection && inInspection)) return;

		if (!touch) e.preventDefault();

		if (!spaceTimerStarted) {
			const now = new Date();

			if (inspection && !inInspection) {
				if (getTimer(INSPECTION_GRACE_PERIOD_TIMEOUT)) return;

				setTimerParams({
					spaceTimerStarted: now.getTime(),
					canStart: true,
				});

				return true;
			}

			setTimerParams({
				spaceTimerStarted: now.getTime(),
			});

			setTimer(
				START_TIMEOUT,
				setTimeout(() => {
					if (touch && freezeTime > 0 && activeTouch.current?.holding) {
						activeTouch.current.canSwipe = false;
					}
					setTimerParams({
						canStart: true,
					});
				}, freezeTime * 1000),
			);
			return true;
		}
	}

	function clearHold() {
		stopTimer(START_TIMEOUT);
		setTimerParams({spaceTimerStarted: 0, canStart: false});
	}

	function keyupSpace(e, touch = false) {
		const freezeTime = getSettings().freeze_time;

		if (
			dialogBlocked ||
			isPopupOpen() ||
			smartTimerOn ||
			(e.keyCode !== 32 && !touch) ||
			!spaceTimerStarted ||
			manualEntry
		)
			return;

		clearHold();
		if (cubeBlocksInput) return;
		if (inspection && !inInspection) {
			startInspection();
			return;
		}

		const now = new Date();

		// Ignore events where space was held for less than .5s
		if (now.getTime() - spaceTimerStarted < freezeTime * 1000) return;

		if (inInspection || !inspection) {
			startTimer();
		}
	}

	/**
	 * When escape key is pressed
	 * - End timer if it has started
	 * - If in inspection countdown, stop inspection
	 * - Reset scramble
	 * - Reset timer state data (startedAt, endedAt, etc.)
	 *
	 * @param e
	 */
	function escapePressed(e) {
		if (dialogBlocked || isPopupOpen() || smartTimerOn || e.code !== 'Escape') {
			return;
		}

		e.preventDefault();

		if (inInspection) {
			clearInspectionTimers(true, true);
		} else if (smartCubeSelected(context) || timeStartedAt) {
			setTimerParams({
				solving: false,
				finalTime: -1,
			});

			setTimeout(() => {
				resetTimerParams(context);
			}, 10);
		}
	}

	return (
		<div
			className="contents"
			onPointerDownCapture={() => {
				pointerInteraction.current = true;
			}}
			onKeyDownCapture={(event) => {
				if (event.key === 'Tab') pointerInteraction.current = false;
				if (
					event.key !== ' ' ||
					!pointerInteraction.current ||
					!(event.target instanceof Element) ||
					!event.target.closest('button')
				)
					return;

				// Reclaim space from clicked buttons before picker triggers handle it.
				// Tabbing to a button still allows normal keyboard activation.
				keydownSpace(event, false, true);
				if (event.defaultPrevented) {
					capturedSpace.current = true;
					event.stopPropagation();
				}
			}}
			onKeyUpCapture={(event) => {
				if (event.key !== ' ' || !capturedSpace.current) return;
				capturedSpace.current = false;
				// Buttons activate on keyup; only the timer should consume this press.
				event.preventDefault();
				event.stopPropagation();
				keyupSpace(event);
				// Release picker focus once the timer takes over so subsequent keys
				// reach the timer instead of being ignored as button interactions.
				if (event.target instanceof Element) event.target.closest('button')?.blur();
			}}
		>
			{props.children}
		</div>
	);
}
