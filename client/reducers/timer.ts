import {TimerStore} from '@/components/timer/@types/interfaces';

const smartState = {
	smartCubeConnected: false,
	smartCubeConnecting: false,
	smartCanStart: false,
	smartTurns: [],
	smartDeviceId: '',
	smartCubePuzzle: null,
	smartCurrentState: 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB',
	smartSolvedState: 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB',
	smartCubeNeedsSolve: false,
};

const defaultTimerState = {
	timeStartedAt: null,
	finalTime: undefined,
	solving: false,
	spaceTimerStarted: 0,
	inspectionTimer: 0,
	startEnabled: false,
	manualTime: '',
	notification: null,
	editScramble: false,
	manualEntryErr: null,
	inInspection: false,
	scrambleLocked: false,
	sessionSolveCount: 0,
	heightSmall: false,
	dnfTime: false,
	addTwoToSolve: false,
	stackMatInit: false,
	canStart: false,

	disabled: false,
	scramble: '',
	previousScramble: undefined,
};

const initialState: TimerStore = {
	...defaultTimerState,
	...smartState,
};

// TODO revisit all of these
export default (state = initialState, action) => {
	switch (action.type) {
		case 'RESET_TIMER_PARAMS': {
			return {
				...state,
				...defaultTimerState,
				...smartState,
			};
		}

		case 'SET_TIMER_PARAM': {
			const {params} = action.payload;

			return {
				...state,
				...params,
			};
		}

		case 'TURN_SMART_CUBE': {
			const {
				payload: {turn, completedAt, timing},
			} = action;
			const smartTurns = [...state.smartTurns];

			smartTurns.push({
				turn,
				completedAt,
				timing,
			});

			return {
				...state,
				smartTurns,
			};
		}

		case 'SET_TIMER_DISABLED': {
			const {disabled} = action.payload;

			return {
				...state,
				timerDisabled: disabled,
			};
		}

		default: {
			return state;
		}
	}
};
