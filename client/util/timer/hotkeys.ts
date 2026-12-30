import {useDialogBlocked} from '@/components/ui/dialog';
import {getTimerStore} from '@/util/store/getTimer';
import {useHotkeys} from 'react-hotkeys-hook';

export const HOTKEY_MAP = {
	DELETE_LAST_TIME: ['alt+z', 'meta+z'],
	TOGGLE_OK: ['ctrl+1', 'meta+1', '1'],
	TOGGLE_PLUS_TWO: ['ctrl+2', 'meta+2', '2'],
	TOGGLE_DNF: ['ctrl+3', 'meta+3', '3'],
	RESET_INSPECTION: ['esc'],
	TOGGLE_INSPECTION_MODE: ['alt+i', 'i'],
	TOGGLE_FOCUS_MODE: ['alt+f', 'f'],
	CHANGE_CUBE_222: ['alt+2'],
	CHANGE_CUBE_333: ['alt+3'],
	CHANGE_CUBE_444: ['alt+4'],
	CHANGE_CUBE_555: ['alt+5'],
	CHANGE_CUBE_666: ['alt+6'],
	CHANGE_CUBE_777: ['alt+7'],
	CHANGE_CUBE_PYRAM: ['alt+p'],
	CHANGE_CUBE_MINX: ['alt+m'],
	CHANGE_CUBE_CLOCK: ['alt+c'],
	CHANGE_CUBE_SKEWB: ['alt+s'],
	CHANGE_CUBE_OTHER: ['alt+o'],
} satisfies Record<string, string[]>;

type HotkeyAction = keyof typeof HOTKEY_MAP;

export type HotkeyHandlers = Partial<Record<HotkeyAction, () => void>>;

const ACTION_BY_HOTKEY = new Map(
	Object.entries(HOTKEY_MAP).flatMap(([action, hotkeys]) =>
		hotkeys.map((hotkey): [string, HotkeyAction] => [hotkey, action as HotkeyAction]),
	),
);

function isTimerRunning() {
	return getTimerStore('timeStartedAt') !== null;
}

export function useTimerHotkeys(handlers: HotkeyHandlers) {
	const blocked = useDialogBlocked();
	const actions = Object.keys(handlers) as HotkeyAction[];
	useHotkeys(
		actions.flatMap((action) => HOTKEY_MAP[action]),
		(_event, {hotkey}) => {
			const action = ACTION_BY_HOTKEY.get(hotkey);
			if (action) handlers[action]?.();
		},
		{enabled: !blocked, ignoreEventWhen: isTimerRunning},
	);
}
