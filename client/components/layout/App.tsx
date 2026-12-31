import {setGeneral} from '@/actions/general';
import {getAlgorithmSetName} from '@/components/algorithms/algorithm-data';
import Banned from '@/components/layout/Banned';
import Header from '@/components/layout/Header';
import {initAnonymousAppData, initAppData, setBrowserSessionId} from '@/components/layout/init';
import LoadingCover from '@/components/layout/LoadingCover';
import {updateThemeColors} from '@/components/layout/themes';
import TopNav from '@/components/layout/TopNav';
import Wrapper from '@/components/layout/wrapper/Wrapper';
import {DemoImportProvider} from '@/components/login/DemoImport';
import {ALGORITHMS_PATH, getAlgorithmPath} from '@/shared/algorithms/sets';
import {UserAccount} from '@/types/user';
import {loadTimerFont} from '@/util/fonts/timer_font';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useMe} from '@/util/hooks/useMe';
import {useSettings} from '@/util/hooks/useSettings';
import {isOnline, onReconnect} from '@/util/online';
import {initPageTitleBlink} from '@/util/page_title_blink';
import {initSocketIO} from '@/util/socket/socketio';
import {whenIdle} from '@/util/when_idle';
import React, {ReactNode, useCallback, useEffect, useLayoutEffect} from 'react';
import {useDispatch} from 'react-redux';
import {useRouteMatch} from 'react-router-dom';
import {Dispatch} from 'redux';

interface Props {
	path?: string;
	noPadding?: boolean;
	standalone?: boolean;
	children?: ReactNode;
	hideTopNav?: boolean;
	restricted?: boolean;
	renderBeforeAppLoad?: boolean;
}

let appDataStarted = false;

function startAppData(me: UserAccount, dispatch: Dispatch<any>, callback: () => void) {
	if (appDataStarted) {
		return;
	}
	appDataStarted = true;

	if (isOnline()) initSocketIO();
	else onReconnect(initSocketIO);
	initAppData(me, dispatch, callback);
}

export default function App(props: Props = {}) {
	const me = useMe();
	if (me?.banned_forever || me?.banned_until) {
		return <Banned />;
	}

	return (
		<DemoImportProvider>
			<AppContent {...props} />
		</DemoImportProvider>
	);
}

function AppContent(props: Props) {
	const {path, standalone, children, hideTopNav, restricted} = props;

	const dispatch = useDispatch();
	const appLoaded = useGeneral('app_loaded');
	const me = useMe();
	const timerFontFamily = useSettings('timer_font_family');
	const {eventType, algoType, caseId} = useRouteMatch<{
		eventType: string;
		algoType: string;
		caseId?: string;
	}>().params;
	const algorithmSet = eventType && algoType && getAlgorithmSetName(eventType, algoType);
	const algorithmsHome = path === ALGORITHMS_PATH;
	const renderBeforeAppLoad =
		props.renderBeforeAppLoad && !(me && (algorithmSet || algorithmsHome));

	useEffect(() => {
		if (appLoaded) {
			loadTimerFont(timerFontFamily);
		}
	}, [appLoaded, timerFontFamily]);

	const appInitiated = useCallback(() => {
		setBrowserSessionId(dispatch);
		initPageTitleBlink();
		updateThemeColors();
		dispatch(setGeneral('app_loaded', true));
	}, [dispatch]);

	useLayoutEffect(() => {
		// Demo data is local and synchronous, so initialize it before the first paint.
		if (!me && !appLoaded) {
			initAnonymousAppData(appInitiated);
		}
	}, [appInitiated, appLoaded, me]);

	useEffect(() => {
		if (!me || appLoaded) {
			return;
		}

		// The page is already showing and doesn't need the local data, so load it once the page is interactive
		if (renderBeforeAppLoad) {
			whenIdle(() => startAppData(me, dispatch, appInitiated));
		} else {
			startAppData(me, dispatch, appInitiated);
		}
	}, [appInitiated, appLoaded, dispatch, me, renderBeforeAppLoad]);

	if (typeof window !== 'undefined') {
		if (!me && restricted) {
			window.location.href =
				'/login?redirect=' + encodeURIComponent(window.location.pathname);
			return;
		}
	}

	if (!me && restricted && !standalone) {
		return null;
	}

	if (standalone) {
		return (
			<div className="bg-background min-h-screen">
				{hideTopNav ? null : <TopNav />}
				{children}
			</div>
		);
	}

	const wrapperProps = {
		...props,
		children: null,
	};

	const pagePath = algorithmSet ? getAlgorithmPath(eventType, algoType) : (path ?? '');

	return (
		<>
			{!caseId && (
				<Header
					path={pagePath}
					title={
						algorithmSet
							? `${algorithmSet} Algorithms & Practice Timer | CubeDesk`
							: algorithmsHome
								? 'Algorithms – OLL, PLL, ZBLL, CMLL & More | CubeDesk'
								: path === '/' && !me
									? "CubeDesk - Rubik's Cube Timer | 1v1 | Algorithms"
									: undefined
					}
					description={
						algorithmSet
							? `Practice ${algorithmSet} algorithms with diagrams, case-specific scrambles and a free timer. Drill individual cases or your favorites without signing up.`
							: algorithmsHome
								? 'Learn and drill speedcubing algorithm sets with diagrams, case-specific scrambles and a free timer. Choose from OLL, PLL, COLL, ZBLL, CMLL, ELL and 2x2 CLL.'
								: path === '/' && !me
									? "Time Rubik's Cube solves, track averages and practice algorithms for free. Start without an account or sign up to sync your solves across devices."
									: undefined
					}
				>
					{(path === '/' || algorithmSet || algorithmsHome) && (
						<link rel="canonical" href={`${process.env.BASE_URI}${pagePath}`} />
					)}
				</Header>
			)}
			{me && !renderBeforeAppLoad ? <LoadingCover fadeOut={appLoaded} /> : null}
			{appLoaded || renderBeforeAppLoad || (!me && path === '/') ? (
				<Wrapper {...wrapperProps}>{children}</Wrapper>
			) : null}
		</>
	);
}
