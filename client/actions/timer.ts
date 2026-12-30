import {TimerStore} from '@/components/timer/@types/interfaces';

export function turnSmartCube(turn, completedAt, timing?) {
	return {
		type: 'TURN_SMART_CUBE',
		payload: {
			turn,
			completedAt,
			timing,
		},
	};
}

export function setTimerParamsAction(params: Partial<TimerStore>) {
	return {
		type: 'SET_TIMER_PARAM',
		payload: {
			params,
		},
	};
}

export function setTimerDisabled(disabled) {
	return {
		type: 'SET_TIMER_DISABLED',
		payload: {
			disabled,
		},
	};
}
