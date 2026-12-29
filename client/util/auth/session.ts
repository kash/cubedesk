import {listenForOtherTabChanges, postSessionEnded} from '@/db/persist/broadcast';
import {
	ACCOUNT_KEY,
	clearStoredAccount,
	disablePersistence,
	getActiveUserId,
	getDemoDatabase,
	setActiveUserId,
} from '@/db/persist/database';
import {forgetPracticeAccount} from '@/db/persist/offline';
import {getSessionDb} from '@/db/sessions/init';
import {getSettingsDb} from '@/db/settings/init';
import {clearLocalSettings} from '@/db/settings/local';
import {getSolveDb} from '@/db/solves/init';
import {clearAllSolveStatCache} from '@/db/solves/stats/solves/caching';

const CLEANUP_PREFIX = 'clearing:';
const LOGOUT_PREFIX = 'logout:';

type SessionEnd = 'expired' | 'deleted' | 'logout';

export function initAccountSession(userId: string | undefined) {
	if (!userId) {
		void clearExpiredAccount();
		return;
	}

	setActiveUserId(userId);
	try {
		localStorage.setItem(ACCOUNT_KEY, userId);
	} catch {
		disablePersistence('account storage unavailable');
	}
	listenForOtherTabChanges(leaveAccount);
	window.addEventListener('storage', (event) => {
		if (event.key === ACCOUNT_KEY && event.oldValue === userId && event.newValue !== userId) {
			leaveAccount();
		}
	});
}

function storedAccount() {
	try {
		return localStorage.getItem(ACCOUNT_KEY);
	} catch {
		return null;
	}
}

async function clearExpiredAccount() {
	const owner = storedAccount();
	if (owner === '') return;
	try {
		const logout = owner?.startsWith(LOGOUT_PREFIX);
		const prefix = logout ? LOGOUT_PREFIX : CLEANUP_PREFIX;
		const userId = owner?.startsWith(prefix)
			? owner.slice(prefix.length)
			: (owner ?? (await getDemoDatabase()?.meta.get('sync'))?.userId);
		if (!userId || userId === 'demo' || storedAccount() !== owner) return;
		await clearAccount(userId, logout ? 'logout' : 'expired');
	} catch (error) {
		console.error('Could not check for expired account data', error);
	}
}

function stopAccount() {
	setActiveUserId(null);
	getSolveDb().clear();
	getSessionDb().clear();
	getSettingsDb()?.clear();
	clearAllSolveStatCache();
	document.body.hidden = true;
}

function loginUrl() {
	return '/login?redirect=' + encodeURIComponent(window.location.pathname);
}

function leaveAccount() {
	if (!getActiveUserId()) return;
	stopAccount();
	window.location.replace(loginUrl());
}

export async function endSession(reason: SessionEnd) {
	const userId = getActiveUserId();
	if (!userId) return;

	stopAccount();
	postSessionEnded(userId);
	await clearAccount(userId, reason);
	window.location.replace(reason === 'expired' ? loginUrl() : '/');
}

async function clearAccount(userId: string, reason: SessionEnd) {
	const pending = (reason === 'logout' ? LOGOUT_PREFIX : CLEANUP_PREFIX) + userId;
	let failed = false;
	try {
		const owner = storedAccount();
		if (owner === userId || owner === null) {
			localStorage.setItem(ACCOUNT_KEY, pending);
		}
	} catch (error) {
		failed = true;
		console.error('Could not mark local account data for removal', error);
	}

	try {
		forgetPracticeAccount(userId);
		if (reason !== 'logout') clearLocalSettings(userId);
	} catch (error) {
		failed = true;
		console.error('Could not remove local account settings', error);
	}

	try {
		if (reason === 'deleted') {
			await getDemoDatabase()?.pendingSolves.where('userId').equals(userId).delete();
		}
		await Promise.race([
			clearStoredAccount(userId),
			new Promise<never>((_, reject) =>
				setTimeout(() => reject(new Error('Account cleanup timed out')), 5000),
			),
		]);
		if (!failed && storedAccount() === pending) localStorage.setItem(ACCOUNT_KEY, '');
	} catch (error) {
		failed = true;
		console.error('Could not remove local account data', error);
	}
	if (failed) {
		window.alert(
			'You are signed out, but some account data may remain on this device. Close other CubeDesk tabs and reload to retry. Clearing site data also removes demo solves and other accounts’ preferences.',
		);
	}
}
