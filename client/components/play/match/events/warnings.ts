import {displayTimerAlert} from '@/components/timer/helpers/notification';
import {useMe} from '@/util/hooks/useMe';
import {useSocketListener} from '@/util/hooks/useSocketListener';
import {Timer} from 'phosphor-react';

export function listenForMatchWarnings() {
	const me = useMe();

	useSocketListener('inactivityBeforeSolveStartsWarning', (opponent, secondsToStart) => {
		const isMe = opponent.id === me.id;

		let message;
		if (isMe) {
			message = `You have ${secondsToStart} seconds to start solving`;
		} else {
			message = `${opponent.username} has ${secondsToStart} seconds to start solving`;
		}

		displayTimerAlert({text: message, icon: Timer});
	});

	useSocketListener('solveTakingTooLongWarning', (opponent, secondsToFinish) => {
		const isMe = opponent.id === me.id;

		let message;
		if (isMe) {
			message = `You have ${secondsToFinish} seconds to finish your solve`;
		} else {
			message = `${opponent.username} has ${secondsToFinish} seconds to finish their solve`;
		}

		displayTimerAlert({text: message, icon: Timer});
	});
}
