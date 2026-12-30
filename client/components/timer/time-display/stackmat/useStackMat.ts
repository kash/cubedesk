import {endTimer, startTimer} from '@/components/timer/helpers/events';
import {setTimerParams} from '@/components/timer/helpers/params';
import {ITimerContext, useTimerContext} from '@/components/timer/Timer';
import {useSettings} from '@/util/hooks/useSettings';
import {getTimerStore} from '@/util/store/getTimer';
import {useEffect, useRef, useState} from 'react';
import type {StackMatFrame} from './decoder';
import {StackMatInput} from './input';

export type StackMatStatus =
	'select' | 'permission' | 'missing' | 'blocked' | 'off' | 'idle' | 'reset' | 'hands' | 'ready';

const SIGNAL_TIMEOUT_MS = 750;
const MAX_INIT_RETRIES = 5;
const GESTURE_EVENTS = ['pointerdown', 'keydown', 'touchstart'] as const;

export function stackMatConnected(status: StackMatStatus) {
	return status === 'idle' || status === 'reset' || status === 'hands' || status === 'ready';
}

function getStatus({header, timeMs}: StackMatFrame, running: boolean): StackMatStatus {
	if (header === 'A') return 'ready';
	if (header === 'C') return 'hands';
	if (!running && timeMs > 0) return 'reset';
	return 'idle';
}

function getErrorName(e: unknown) {
	return e instanceof Error || e instanceof DOMException ? e.name : '';
}

export function useStackMat(enabled: boolean): StackMatStatus {
	const stackMatId = useSettings('stackmat_id');
	const context = useTimerContext();
	const contextRef = useRef<ITimerContext>(context);
	const [status, setStatus] = useState<StackMatStatus>('off');

	useEffect(() => {
		contextRef.current = context;
	}, [context]);

	useEffect(() => {
		if (!enabled || !stackMatId) return;

		let cancelled = false;
		let device: StackMatInput | null = null;
		let connecting = false;
		let retryTimeout: ReturnType<typeof setTimeout> | undefined;
		let permission: PermissionStatus | null = null;
		let signalTimeout: ReturnType<typeof setTimeout> | undefined;
		let previousTime: number | null = null;
		let repeated = false;
		let started = false;

		function cancelSolve() {
			if (!started) return;
			started = false;
			setTimerParams({solving: false, timeStartedAt: null, finalTime: -1});
		}

		function signalLost() {
			previousTime = null;
			cancelSolve();
			setStatus('off');
		}

		function handleFrame(frame: StackMatFrame) {
			clearTimeout(signalTimeout);
			signalTimeout = setTimeout(signalLost, SIGNAL_TIMEOUT_MS);

			const {header, timeMs} = frame;
			const advancing = previousTime !== null && timeMs > previousTime;
			const duplicate = timeMs === previousTime && !repeated;
			repeated = timeMs === previousTime;
			previousTime = timeMs;

			const stopped = header === 'S' || header === 'I';
			const running =
				timeMs === 0 ? header === ' ' : !stopped && (advancing || (started && duplicate));
			setStatus(getStatus(frame, running));
			if (contextRef.current.disabled) return;

			if (running && !started) {
				started = true;
				startTimer();
			} else if (!running && timeMs === 0) {
				cancelSolve();
				if (!getTimerStore('solving') && (getTimerStore('finalTime') ?? 0) > 0) {
					setTimerParams({finalTime: -1});
				}
			} else if (!running && started) {
				started = false;
				endTimer(
					{...contextRef.current, timeStartedAt: getTimerStore('timeStartedAt')},
					timeMs,
				);
			}
		}

		function disconnect() {
			clearTimeout(retryTimeout);
			clearTimeout(signalTimeout);
			signalLost();
			device?.stop();
			device = null;
			connecting = false;
		}

		async function connect(attempt = 0) {
			disconnect();
			const instance = new StackMatInput();
			device = instance;
			connecting = true;
			try {
				await instance.connect(stackMatId, (frame) => {
					if (device === instance) handleFrame(frame);
				});
				if (device !== instance) return;
				connecting = false;

				function inputEnded() {
					if (device !== instance) return;
					disconnect();
					setStatus('missing');
				}

				if (instance.track?.readyState !== 'live') {
					inputEnded();
					return;
				}
				instance.track.addEventListener('ended', inputEnded);
				if (instance.context?.state === 'suspended') setStatus('blocked');
			} catch (e) {
				if (device !== instance) return;
				disconnect();
				const name = getErrorName(e);
				if (name === 'NotAllowedError' || name === 'SecurityError') {
					setStatus('permission');
				} else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
					setStatus('missing');
				} else {
					console.error(e);
					if (attempt < MAX_INIT_RETRIES) {
						retryTimeout = setTimeout(() => connect(attempt + 1), 1000);
					}
				}
			}
		}

		function reconnectIfNeeded() {
			if (cancelled || connecting || device?.track?.readyState === 'live') return;
			connect();
		}

		function resumeAudio() {
			const audioContext = device?.context;
			if (audioContext?.state !== 'suspended') return;
			audioContext
				.resume()
				.then(() => {
					if (device?.context !== audioContext) return;
					setStatus((current) => (current === 'blocked' ? 'off' : current));
				})
				.catch(() => null);
		}

		function handlePermissionChange() {
			if (permission?.state === 'granted') {
				reconnectIfNeeded();
			} else if (permission?.state === 'denied') {
				disconnect();
				setStatus('permission');
			}
		}

		connect();

		const mediaDevices = navigator.mediaDevices;
		mediaDevices?.addEventListener?.('devicechange', reconnectIfNeeded);
		GESTURE_EVENTS.forEach((type) => window.addEventListener(type, resumeAudio, true));

		navigator.permissions
			?.query({name: 'microphone' as PermissionName})
			.then((result) => {
				if (cancelled) return;
				permission = result;
				result.addEventListener('change', handlePermissionChange);
				if (result.state === 'prompt' && connecting) setStatus('permission');
			})
			.catch(() => null);

		return () => {
			cancelled = true;
			disconnect();
			mediaDevices?.removeEventListener?.('devicechange', reconnectIfNeeded);
			GESTURE_EVENTS.forEach((type) => window.removeEventListener(type, resumeAudio, true));
			permission?.removeEventListener('change', handlePermissionChange);
		};
	}, [enabled, stackMatId]);

	return stackMatId ? status : 'select';
}
