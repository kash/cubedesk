import {getSessionDb} from '@/db/sessions/init';
import {fetchSolves} from '@/db/solves/query';
import {Session} from '@/types/session';

interface FetchSessionOptions {
	id?: string;
	name?: string;
}

export function fetchSessionById(id: string) {
	return getSessionDb().get(id);
}

export function fetchSessions(options: FetchSessionOptions = {}) {
	return getSessionDb()
		.find(options)
		.sort((a, b) => {
			if (a.order < b.order) {
				return -1;
			} else if (a.order > b.order) {
				return 1;
			} else {
				const aDate = new Date(a.created_at);
				const bDate = new Date(b.created_at);

				return bDate.getTime() - aDate.getTime();
			}
		});
}

export function getSessionEvents(session: Session) {
	const counts = new Map<string, number>();
	for (const solve of fetchSolves({session_id: session.id, from_timer: true})) {
		counts.set(solve.event_type, (counts.get(solve.event_type) ?? 0) + 1);
	}

	return Array.from(counts, ([id, count]) => ({id, count})).sort((a, b) => b.count - a.count);
}
