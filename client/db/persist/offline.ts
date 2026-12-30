import {ACCOUNT_KEY, ownsLocalData} from '@/db/persist/database';
import {SettingValue} from '@/db/settings/init';
import {getAllLocalSettings} from '@/db/settings/local';
import {UserAccount} from '@/types/user';

const OFFLINE_ACCOUNT = 'cubedesk.practice';

export function rememberPracticeAccount(me: UserAccount, settings: SettingValue[]) {
	if (!ownsLocalData(me.id)) return;
	try {
		const backend = settings.filter((setting) => !setting.local);
		const values = JSON.parse(localStorage.getItem('settings') ?? '{}');
		values[me.id] = {
			...values[me.id],
			...Object.fromEntries(backend.map(({id, value}) => [id, value])),
		};
		localStorage.setItem('settings', JSON.stringify(values));
		localStorage.setItem(
			OFFLINE_ACCOUNT,
			JSON.stringify({
				id: me.id,
				username: me.username,
				keys: backend.map(({id}) => id),
			}),
		);
	} catch (error) {
		console.warn('Could not store offline timer settings', error);
	}
}

export function forgetPracticeAccount(userId: string) {
	if (JSON.parse(localStorage.getItem(OFFLINE_ACCOUNT) ?? 'null')?.id === userId) {
		localStorage.removeItem(OFFLINE_ACCOUNT);
	}
}

export function getPracticeState() {
	if (['/timer', '/home', '/demo'].includes(location.pathname)) {
		history.replaceState(null, '', '/');
	}
	try {
		const account = JSON.parse(localStorage.getItem(OFFLINE_ACCOUNT) ?? 'null');
		if (!account?.id || account.id !== localStorage.getItem(ACCOUNT_KEY)) return {};
		const local = getAllLocalSettings(account.id);
		const settings = Object.fromEntries(account.keys.map((key: string) => [key, local[key]]));
		return {
			account: {me: {id: account.id, username: account.username}, friends: {}},
			ssr: {fromCache: true, app_bootstrap: {settings, statsModule: null}},
		};
	} catch {
		return {};
	}
}
