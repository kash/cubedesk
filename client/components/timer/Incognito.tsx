import {setGeneral} from '@/actions/general';
import History from '@/components/modules/history/History';
import {TimerModuleType} from '@/components/timer/@types/enums';
import {TimerCustomModuleOptions} from '@/components/timer/@types/interfaces';
import {setTimerParams} from '@/components/timer/helpers/params';
import {getAverage} from '@/db/solves/stats/solves/average/get-average';
import {RootState} from '@/reducers/reducers';
import {Solve} from '@/types/solve';
import {GeneralAllParams, useGeneral} from '@/util/hooks/useGeneral';
import {getTimeString} from '@/util/time';
import React from 'react';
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
			setSession({eventType: savedEventType, solves: [], footerHidden: false});
		}
		setTimerParams({
			finalTime: -1,
			notification: null,
			editScramble: false,
			previousScramble: undefined,
		});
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
	const temporary = {solves, setPenalty, deleteSolve};
	const modules: TimerCustomModuleOptions[] = [
		{
			hideAllOptions: true,
			customBody: () => ({
				module: (
					<div className="flex h-full flex-col gap-2">
						<PracticeStats solves={solves} />
						<div className="min-h-0 flex-1">
							<History temporary={temporary} hotKeysEnabled />
						</div>
					</div>
				),
			}),
		},
		{hideAllOptions: true, moduleType: TimerModuleType.SCRAMBLE},
	];

	return {
		toggleIncognito,
		incognito: {
			...temporary,
			eventType: session.eventType,
			setEventType,
			addSolve: (solve: Solve) => updateSolves((solves) => [solve, ...solves]),
			modules,
			mobileFooter: {
				hidden: session.footerHidden,
				onToggle: () => setSession({...session, footerHidden: !session.footerHidden}),
			},
		},
	};
}

function PracticeStats({solves}: {solves: Solve[]}) {
	const stats = [
		{label: 'Average', value: solves.length >= 3 ? getAverage(solves) : null},
		{label: 'Ao5', value: solves.length >= 5 ? getAverage(solves.slice(0, 5)) : null},
		{label: 'Ao12', value: solves.length >= 12 ? getAverage(solves.slice(0, 12)) : null},
	];

	return (
		<dl className="grid grid-cols-3 gap-1 text-center">
			{stats.map(({label, value}) => (
				<div key={label} className="bg-tmo-module/5 rounded-md py-1.5">
					<dt className="text-text/70 text-xs">{label}</dt>
					<dd className="text-lg font-semibold tabular-nums">{getTimeString(value)}</dd>
				</div>
			))}
		</dl>
	);
}
