import {setGeneral} from '@/actions/general';
import {displayTimerAlert} from '@/components/timer/helpers/notification';
import {setTimerParams} from '@/components/timer/helpers/params';
import {getSetting} from '@/db/settings/query';
import {RootState} from '@/reducers/reducers';
import {Solve} from '@/types/solve';
import {GeneralAllParams, useGeneral} from '@/util/hooks/useGeneral';
import {Detective} from 'phosphor-react';
import {useStore} from 'react-redux';

export function useIncognito(savedEventType: string) {
	const session = useGeneral('incognito_session');
	const store = useStore<RootState>();

	function setSession(next: GeneralAllParams['incognito_session']) {
		store.dispatch(setGeneral('incognito_session', next));
	}

	function toggleIncognito() {
		if (session) {
			setTimerParams({scramble: '', scrambleLocked: false});
			setSession(undefined);
		} else {
			setSession({
				eventType: savedEventType,
				solves: [],
				footerHidden: getSetting('hide_mobile_timer_footer'),
			});
		}
		setTimerParams({
			finalTime: -1,
			notification: null,
			editScramble: false,
			previousScramble: undefined,
		});
		if (!session) {
			displayTimerAlert({
				icon: Detective,
				text: 'Practice solves stay out of your stats and disappear on exit or refresh.',
				duration: 4500,
			});
		}
	}

	function updateSolves(update: (solves: Solve[]) => Solve[]) {
		const current = store.getState().general.incognito_session;
		if (current) setSession({...current, solves: update(current.solves)});
	}

	function setEventType(eventType: string) {
		if (!session || eventType === session.eventType) return;
		setTimerParams({scrambleLocked: false, editScramble: false, finalTime: -1});
		setSession({...session, eventType});
	}

	function setPenalty(solve: Solve, penalty: Pick<Solve, 'dnf' | 'plus_two'>) {
		const time = penalty.dnf ? -1 : (solve.raw_time ?? 0) + (penalty.plus_two ? 2 : 0);
		updateSolves((solves) =>
			solves.map((s) => (s.id === solve.id ? {...s, ...penalty, time} : s)),
		);
	}

	function deleteSolve(solve: Solve) {
		updateSolves((solves) => solves.filter((s) => s.id !== solve.id));
	}

	if (!session) return {toggleIncognito};

	const solves = session.solves.filter((solve) => solve.event_type === session.eventType);
	return {
		toggleIncognito,
		incognito: {
			solves,
			setPenalty,
			deleteSolve,
			eventType: session.eventType,
			setEventType,
			addSolve: (solve: Solve) => updateSolves((solves) => [solve, ...solves]),
			mobileFooter: {
				hidden: session.footerHidden,
				onToggle: () => setSession({...session, footerHidden: !session.footerHidden}),
			},
		},
	};
}
