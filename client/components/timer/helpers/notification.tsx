import {setTimerParam, setTimerParams} from '@/components/timer/helpers/params';
import {NOTIFICATION_TIMEOUT, setTimer, stopTimer} from '@/components/timer/helpers/timers';
import TimerPill from '@/components/timer/TimerPill';
import {getTimerStore} from '@/util/store/getTimer';
import {Icon} from 'phosphor-react';
import React from 'react';

const HIDE_NOTIF_TIMEOUT = 7000;
const alertClass =
	'pointer-events-none relative z-[10000] flex w-full justify-center px-5 transition-[translate,opacity] duration-300 ease-in-out motion-reduce:transition-none';

// This is for the notification that shows up above the scramble
export interface TimerAlertOptions {
	text: string;
	icon: Icon;
	duration?: number;
}

export function displayTimerAlert(
	{text, icon: AlertIcon, duration = HIDE_NOTIF_TIMEOUT}: TimerAlertOptions,
	dontHide?: boolean,
) {
	setTimerParams({
		notification: (
			<div className={`${alertClass} translate-y-0 opacity-100`}>
				<TimerPill role="status">
					<AlertIcon weight="fill" className="size-4 shrink-0" aria-hidden />
					<span>{text}</span>
				</TimerPill>
			</div>
		),
	});

	stopTimer(NOTIFICATION_TIMEOUT);

	if (dontHide) {
		return;
	}

	setTimer(
		NOTIFICATION_TIMEOUT,
		setTimeout(() => {
			const notification = getTimerStore('notification');
			if (!notification) {
				return;
			}

			setTimerParams({
				notification: React.cloneElement(notification, {
					className: `${alertClass} translate-y-[30px] opacity-0`,
				}),
			});
			setTimer(NOTIFICATION_TIMEOUT, setTimeout(removeTimerNotifications, 300));
		}, duration),
	);
}

export function removeTimerNotifications() {
	setTimerParam('notification', null);
}
