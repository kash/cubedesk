import {ITimerContext} from '@/components/timer/Timer';
import {AllSettings} from '@/db/settings/query';
import {isSmartCubeEvent} from '@/util/smart-cube/puzzle';

export function smartCubeSelected(context: ITimerContext) {
	const {eventType, timerType} = context;

	return timerType === 'smart' && isSmartCubeEvent(eventType);
}

export function timesOnDevice(timerType: AllSettings['timer_type']) {
	return timerType === 'smart' || timerType === 'smarttimer';
}

/** The connected smart cube is a different puzzle than the selected event type, so its solves can't be timed */
export function smartCubeMismatched(context: ITimerContext) {
	const {smartCubePuzzle, eventType} = context;
	return !!smartCubePuzzle && smartCubePuzzle !== eventType;
}
