import './stats.css';
import HorizontalNav, {HorizontalNavTab} from '@/components/common/HorizontalNav';
import PageTitle from '@/components/common/PageTitle';
import SessionFilter from '@/components/sessions/SessionFilter';
import AllStats from '@/components/stats/all/AllStats';
import CubeStats from '@/components/stats/cube-stats/CubeStats';
import {fetchSessionById} from '@/db/sessions/query';
import {fetchAllEventTypesSolved, FilterSolvesOptions} from '@/db/solves/query';
import {Stats as StatsSchema} from '@/types/stats';
import {EventType} from '@/util/cubes/event_types';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useMe} from '@/util/hooks/useMe';
import {useSessionDb} from '@/util/hooks/useSessionDb';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {trpc} from '@/util/trpc';
import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';
import {useHistory, useLocation} from 'react-router-dom';

const EVENT_TYPE_QUERY_PARAM = 'eventType';
// Links shared before the rename use cubeType
const LEGACY_EVENT_TYPE_QUERY_PARAM = 'cubeType';
const ALL_TAB_ID = 'all';

export interface IStatsContext {
	all: boolean;
	// Undefined on the "all" tab, where no specific event type is selected
	eventType?: EventType;
	eventTypes: ReturnType<typeof fetchAllEventTypesSolved>;
	stats: StatsSchema;
	filterOptions: FilterSolvesOptions;
}

const StatsContext = createContext<IStatsContext | null>(null);

export function useStatsContext(): IStatsContext {
	const ctx = useContext(StatsContext);
	if (!ctx) {
		throw new Error('useStatsContext must be used within StatsContext.Provider');
	}
	return ctx;
}

function statsLink(eventId: string, sessionId?: string) {
	const params = new URLSearchParams();
	if (eventId !== ALL_TAB_ID) params.set(EVENT_TYPE_QUERY_PARAM, eventId);
	if (sessionId) params.set('sessionId', sessionId);
	return params.size ? `/stats?${params}` : '/stats';
}

export default function Stats() {
	const me = useMe();
	const loggedIn = !!me;

	const [stats, setStats] = useState<StatsSchema | null>(null);

	useEffect(() => {
		if (!loggedIn) {
			return;
		}

		trpc.stats.overview
			.query()
			.then(setStats)
			.catch((e) => console.error(e));
	}, [loggedIn]);

	const history = useHistory();
	const {search} = useLocation();
	useSessionDb();
	const urlParams = new URLSearchParams(search);
	const sessionId = fetchSessionById(urlParams.get('sessionId') || '')?.id;
	const requestedTab =
		urlParams.get(EVENT_TYPE_QUERY_PARAM) ||
		urlParams.get(LEGACY_EVENT_TYPE_QUERY_PARAM) ||
		ALL_TAB_ID;

	const solveUpdate = useSolveDb();

	const eventTypes = useMemo(() => {
		return fetchAllEventTypesSolved(false, sessionId);
		// The local solve database is mutable; its revision invalidates this query.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [solveUpdate, sessionId]);

	const tabId =
		sessionId && !eventTypes.some(({event_type}) => event_type === requestedTab)
			? ALL_TAB_ID
			: requestedTab;
	const all = tabId === ALL_TAB_ID;
	const filterOptions = useMemo<FilterSolvesOptions>(
		() => ({from_timer: true, session_id: sessionId, event_type: all ? undefined : tabId}),
		[all, sessionId, tabId],
	);

	const eventTypeTabs = eventTypes.reduce<HorizontalNavTab[]>((acc, ct) => {
		const eventType = getEventTypeInfoById(ct.event_type);
		if (!eventType) {
			return acc;
		}

		acc.push({
			id: eventType.id,
			value: eventType.name,
			link: statsLink(eventType.id, sessionId),
		});

		return acc;
	}, []);

	const tabs = [
		{
			id: ALL_TAB_ID,
			value: 'All events',
			link: statsLink(ALL_TAB_ID, sessionId),
		},
		...eventTypeTabs,
	];

	let body = <AllStats />;
	if (tabId && tabId !== ALL_TAB_ID) {
		body = <CubeStats />;
	}

	const context = useMemo<IStatsContext>(
		() => ({
			all,
			eventType: getEventTypeInfoById(tabId),
			eventTypes,
			filterOptions,
			stats: stats || ({} as StatsSchema),
		}),
		[all, tabId, eventTypes, filterOptions, stats],
	);

	return (
		<StatsContext.Provider value={context}>
			<div className="stats-page">
				<PageTitle
					pageName="Stats"
					actions={
						loggedIn && (
							<SessionFilter
								align="end"
								value={sessionId}
								onChange={(id) => history.push(statsLink(tabId, id))}
							/>
						)
					}
				>
					<div className="stats-toolbar">
						<HorizontalNav tabs={tabs} tabId={tabId} />
					</div>
				</PageTitle>
				{body}
			</div>
		</StatsContext.Provider>
	);
}
