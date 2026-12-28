import {getMe} from '@/components/store';
import {ownsLocalData} from '@/db/persist/database';
import {AllSettings, getDefaultSettings} from '@/db/settings/query';
import {getLocalStorage, setLocalStorageObject} from '@/util/data/local_storage';
import {migrateDefaultDarkTheme} from '@/util/themes/theme_migration';

export function getAllLocalSettings(userId: string): AllSettings {
	const settingsVal = getLocalStorage('settings');
	let output: AllSettings = {...getDefaultSettings()};

	if (settingsVal && typeof settingsVal === 'object') {
		const userSettings = settingsVal[userId];
		if (userSettings && Object.keys(userSettings).length) {
			output = migrateLocalSettings(userSettings);
			if (output !== userSettings) {
				settingsVal[userId] = output;
				setLocalStorageObject('settings', settingsVal);
			}
		} else {
			settingsVal[userId] = getDefaultSettings();
			setLocalStorageObject('settings', settingsVal);
		}
	} else {
		output = migrateLocalSettings(findLegacyLocalSettings());

		setLocalStorageObject('settings', {
			[userId]: output,
		});
	}

	return output;
}

export function setLocalSettingValue<T extends keyof AllSettings>(
	key: T,
	value: AllSettings[T],
): void {
	const me = getMe();
	const userId = me?.id || 'demo';

	if (me && !ownsLocalData(userId)) return;
	const localSettings = getAllLocalSettings(userId);
	localSettings[key] = value;

	const allSettingsVal = getLocalStorage('settings');
	if (!allSettingsVal?.[userId]) return;
	allSettingsVal[userId] = localSettings;

	setLocalStorageObject('settings', allSettingsVal);
}

/** Returns the same object when nothing changed, so callers know whether to save */
function migrateLocalSettings(settings: AllSettings): AllSettings {
	const output = migrateDefaultDarkTheme(settings);

	// The GAN Smart Timer option became Smart Timer when it started supporting other brands
	const timerType: string = output.timer_type;
	if (timerType === 'gantimer') {
		return {...output, timer_type: 'smarttimer'};
	}

	return output;
}

export function streamSettingsKey(userId: string) {
	return 'cubedesk-overlay:' + userId;
}

export function clearLocalSettings(userId: string) {
	localStorage.removeItem(streamSettingsKey(userId));
	const settingsVal = getLocalStorage('settings');
	if (settingsVal?.[userId]) {
		delete settingsVal[userId];
		setLocalStorageObject('settings', settingsVal);
	}
}

function findLegacyLocalSettings() {
	const defaultSettings = getDefaultSettings();
	const newSettings = {...defaultSettings};

	for (const key of Object.keys(defaultSettings)) {
		const localValue = getLocalStorage(key);

		if (localValue === null || localValue === undefined) {
			continue;
		}

		newSettings[key] = localValue;
	}

	return newSettings;
}
