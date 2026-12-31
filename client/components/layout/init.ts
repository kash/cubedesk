import {addFriendships} from '@/actions/account';
import {setGeneral} from '@/actions/general';
import {initStatsModuleStore} from '@/actions/stats';
import {getMe, getStore} from '@/components/store';
import {disablePersistence, getActiveUserId, ownsLocalData} from '@/db/persist/database';
import {loadDemoSolves} from '@/db/persist/demo';
import {removeLegacyLocalData} from '@/db/persist/legacy';
import {holdTabLock} from '@/db/persist/locks';
import {rememberPracticeAccount} from '@/db/persist/offline';
import {startPracticeSync} from '@/db/persist/practice';
import {loadLocalSnapshot, refetchSolvesAndSessions} from '@/db/persist/sync';
import {initSessionDb} from '@/db/sessions/init';
import {initSettingsDb, SettingValue} from '@/db/settings/init';
import {getAllLocalSettings} from '@/db/settings/local';
import {getDefaultSettings} from '@/db/settings/query';
import {getSolveDb, initSolveDb} from '@/db/solves/init';
import {clearAllSolveStatCache} from '@/db/solves/stats/solves/caching';
import {generateId} from '@/shared/code';
import {AppBootstrap} from '@/types/bootstrap';
import {UserAccount} from '@/types/user';
import {isOnline} from '@/util/online';
import {trpc} from '@/util/trpc';
import {Dispatch} from 'redux';

export function initAnonymousAppData(callback) {
	if (typeof window === 'undefined') {
		return;
	}

	disablePersistence('demo');
	removeLegacyLocalData();

	const localSettings = {...getDefaultSettings(), ...getAllLocalSettings('demo')};
	const settingValues = Object.keys(localSettings).map((key) => ({
		id: key,
		local: true,
		value: localSettings[key],
	}));
	initSettingsDb(settingValues);
	initSessionDb([]);
	initSolveDb([]);

	callback();
	void restoreDemoSolves();
}

async function restoreDemoSolves() {
	const stored = await loadDemoSolves();
	if (!stored.length) {
		return;
	}

	const solveDb = getSolveDb();
	initSolveDb([...stored.filter((solve) => !solveDb.get(solve.id)), ...solveDb.all()]);
}

// Reading the local copy should be much faster than this. If IndexedDB hangs, fetch from the server instead.
const LOCAL_DATA_TIMEOUT_MS = 8000;

export async function initAppData(
	me: UserAccount,
	dispatch: Dispatch<any>,
	callback,
): Promise<any> {
	if (typeof window === 'undefined') {
		return;
	}

	if (getActiveUserId() !== me.id) return;
	removeLegacyLocalData();
	holdTabLock();

	// Embedded in the page by the server when available, so these usually need no requests
	const bootstrap = getAppBootstrap();

	const promises: Promise<unknown>[] = [
		initStatsModule(dispatch, bootstrap),
		initSettings(me, bootstrap),
		initSolvesAndSessions(me),
	];

	// Not needed to show the app, so loaded in the background. Algorithm data loads when something first needs it.
	if (isOnline()) {
		getAllFriends(dispatch).catch((error) => {
			console.error('Could not load friends', error);
		});
	}

	try {
		await Promise.all(promises);
	} catch (e) {
		console.error(e);
	}

	// Settings (e.g. custom event types) are now loaded, so recompute any stats read before then
	clearAllSolveStatCache();

	callback();
}

async function initSolvesAndSessions(me: UserAccount) {
	const local = await loadLocalSnapshot(me, LOCAL_DATA_TIMEOUT_MS);
	if (getActiveUserId() !== me.id) return;
	if (local) {
		initSolveDb(local.solves);
		initSessionDb(local.sessions);
	}

	const fromCache = !!getStore().getState().ssr?.fromCache;
	if (!fromCache && !local?.current) {
		void refetchSolvesAndSessions(me, {hasLocalData: !!local});
	}
	startPracticeSync(me.id, fromCache);
}

/**
 * Reloads all solves and sessions from the server, e.g. after a change made only on the server
 */
export async function initAllSolves() {
	const me = getMe();
	if (!me) {
		return;
	}

	await refetchSolvesAndSessions(me, {forceNewHash: true});
}

export function setBrowserSessionId(dispatch: Dispatch<any>) {
	const currentId = getStore().getState()?.general?.browserSessionId;

	if (currentId) {
		return;
	}

	const newSessionId = generateId();
	dispatch(setGeneral('browser_session_id', newSessionId));
}

function getAppBootstrap(): AppBootstrap | null {
	return getStore().getState().ssr?.app_bootstrap ?? null;
}

async function initStatsModule(dispatch: Dispatch<any>, bootstrap: AppBootstrap | null) {
	const statsModule = bootstrap ? bootstrap.statsModule : await trpc.stats.module.query();
	dispatch(initStatsModuleStore(statsModule));
}

async function initSettings(me: UserAccount, bootstrap: AppBootstrap | null) {
	const userId = me.id;
	const backendSettings = (bootstrap ? bootstrap.settings : await trpc.setting.get.query()) ?? {};

	if (getActiveUserId() !== userId) return;
	const settings: SettingValue[] = [];
	const localSettings = ownsLocalData(userId)
		? getAllLocalSettings(userId)
		: getDefaultSettings();
	const defaultSettings = {...getDefaultSettings()};

	for (const key of Object.keys(defaultSettings)) {
		const setting = {
			id: key,
			local: true,
			value: defaultSettings[key],
		};

		if (key in backendSettings) {
			setting.value = backendSettings[key];
			setting.local = false;
		} else if (localSettings[key] !== undefined && localSettings[key] !== null) {
			setting.value = localSettings[key];
		}

		settings.push(setting);
	}

	initSettingsDb(settings);
	rememberPracticeAccount(me, settings);
}

async function getAllFriends(dispatch) {
	const friendships = await trpc.friendship.list.query();
	return dispatch(addFriendships(friendships));
}
