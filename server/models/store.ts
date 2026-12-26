import {setSsrValue} from '@/actions/ssr';
import {getSettingsByUserId, getStatsModuleFromSettings} from '@/server/models/settings';
import {getClientMeForSession} from '@/server/models/user_account';
import {logger} from '@/server/services/logger';
import {clearExpiredBan, verifySessionToken} from '@/server/util/auth';

async function loadSettings(userId: string) {
	try {
		return {settings: await getSettingsByUserId(userId)};
	} catch (error) {
		logger.warn('Could not load app bootstrap data', {error});
		return null;
	}
}

/**
 * Embeds the data the app waits on before showing anything, saving the client a round trip after the page loads.
 * If this fails, the client fetches it instead.
 */
function setAppBootstrap(store, settings: Awaited<ReturnType<typeof getSettingsByUserId>>) {
	try {
		store.dispatch(
			setSsrValue('app_bootstrap', {
				settings,
				statsModule: getStatsModuleFromSettings(settings),
			}),
		);
	} catch (error) {
		logger.warn('Could not load app bootstrap data', {error});
	}
}

export async function initUserAccount(store, req) {
	const session = verifySessionToken(req.cookies.session);
	if (!session) {
		return null;
	}

	const [me, bootstrap] = await Promise.all([
		getClientMeForSession(session),
		loadSettings(session.user_id),
	]);
	if (!me) {
		return null;
	}

	await clearExpiredBan(me);

	store.dispatch({
		type: 'SET_ME',
		payload: {
			me,
		},
	});

	if (bootstrap) {
		setAppBootstrap(store, bootstrap.settings);
	}

	return me;
}
