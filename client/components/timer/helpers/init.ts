import {ITimerContext} from '@/components/timer/Timer';
import {waitForSolveSync} from '@/db/persist/sync-status';
import {fetchSessionById} from '@/db/sessions/query';
import {createSessionDb} from '@/db/sessions/update';
import {getSetting} from '@/db/settings/query';
import {setSetting} from '@/db/settings/update';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {Dispatch} from 'redux';

// Creates session if none exist already
export async function initTimer(dispatch: Dispatch<any>, context: ITimerContext) {
	const {inDialog, demoMode} = context;
	const eventType = getSetting('event_type');
	const ct = getEventTypeInfoById(eventType);

	if (demoMode) {
		if (!fetchSessionById('demo')) {
			await createSessionDb({
				demo_mode: true,
				name: 'Demo Session',
				id: 'demo',
			});
		}
		setSetting('session_id', 'demo');
	} else if (!inDialog) {
		// If, for some reason, the event type is not valid, set it to 3x3
		if (!ct) {
			setSetting('event_type', '333');
		}

		await waitForSolveSync();
		const currentSessionId = getSetting('session_id');
		if (!currentSessionId || !fetchSessionById(currentSessionId)) {
			const session = await createSessionDb({
				name: 'New Session',
			});
			setSetting('session_id', session.id);
		}
	}
}
