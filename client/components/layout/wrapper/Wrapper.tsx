import {setGeneral} from '@/actions/general';
import GuestHeader from '@/components/layout/GuestHeader';
import Nav from '@/components/layout/nav/Nav';
import {NAV_LINKS} from '@/components/layout/nav/nav-links';
import {updateThemeColors} from '@/components/layout/themes';
import TopNav from '@/components/layout/TopNav';
import DemoRestricted from '@/components/layout/wrapper/DemoRestricted';
import {SolveSyncProvider} from '@/components/layout/wrapper/SolveSyncIndicator';
import {Toaster} from '@/components/ui/sonner';
import {RootState} from '@/reducers/reducers';
import {ALGORITHMS_PATH} from '@/shared/algorithms/sets';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useMe} from '@/util/hooks/useMe';
import {useSettings} from '@/util/hooks/useSettings';
import React, {ReactNode, useEffect} from 'react';
import {useDispatch, useSelector} from 'react-redux';
import {useRouteMatch} from 'react-router-dom';

interface Props {
	noPadding?: boolean;
	hideTopNav?: boolean;
	children: ReactNode;
}

export default function Wrapper(props: Props) {
	const {hideTopNav, noPadding} = props;

	const me = useMe();
	const dispatch = useDispatch();
	const match = useRouteMatch();

	const appLoaded = useGeneral('app_loaded');
	const navCollapsed = useSettings('nav_collapsed');
	const forceNavCollapsed = useGeneral('force_nav_collapsed');
	const focusMode = useSettings('focus_mode');
	const incognito = useSelector(
		(state: RootState) => match.path === '/' && !!state.general.incognito_session,
	);
	const mobileMode = useGeneral('mobile_mode');
	const primaryColor = useSettings('primary_color');
	const secondaryColor = useSettings('secondary_color');
	const backgroundColor = useSettings('background_color');
	const moduleColor = useSettings('module_color');
	const buttonColor = useSettings('button_color');
	const textColor = useSettings('text_color');

	useEffect(() => {
		function isShortLandscape() {
			const orientation = window.screen.orientation?.type;
			const landscape = orientation
				? orientation.startsWith('landscape')
				: window.innerWidth > window.innerHeight;
			return landscape && window.innerHeight <= 500;
		}

		function updateLayout() {
			const shortLandscape = isShortLandscape();
			dispatch(setGeneral('force_nav_collapsed', window.innerWidth <= 1080));
			dispatch(setGeneral('short_landscape', shortLandscape));
			dispatch(setGeneral('mobile_mode', window.innerWidth <= 750 && !shortLandscape));
		}
		updateLayout();
		window.addEventListener('resize', updateLayout);
		return () => window.removeEventListener('resize', updateLayout);
	}, [dispatch]);

	useEffect(() => {
		if (!appLoaded || typeof document === 'undefined') {
			return;
		}

		updateThemeColors();
	}, [
		appLoaded,
		buttonColor,
		primaryColor,
		secondaryColor,
		backgroundColor,
		moduleColor,
		textColor,
	]);

	let nav: ReactNode = <Nav />;
	if (hideTopNav || !me || incognito) {
		nav = null;
	}

	const showTopNav = !me && !hideTopNav && match.path !== '/';

	function isPageAuthBlocked() {
		if (me) {
			return false;
		}

		for (const navLink of NAV_LINKS) {
			if (navLink.loginRequired && match.path.match(navLink.match)) {
				return true;
			}
		}

		return false;
	}

	let body = props.children;
	if (isPageAuthBlocked()) {
		body = <DemoRestricted />;
	}

	let gridColumns = 'grid-cols-[18rem_1fr]';

	if (navCollapsed || forceNavCollapsed) {
		gridColumns = 'grid-cols-[80px_1fr]';
	}

	if (focusMode || mobileMode || !nav) {
		gridColumns = 'grid-cols-1';
	}

	const bodyClasses = [
		'grid',
		'h-full',
		'min-h-screen',
		'w-full',
		'box-border',
		'bg-background',
		gridColumns,
	];
	if (mobileMode && nav && !focusMode) {
		bodyClasses.push('pt-[55px]');
	}
	let guestNav: ReactNode = null;
	if (showTopNav && match.path.startsWith(ALGORITHMS_PATH)) {
		guestNav = <GuestHeader className="bg-background fixed top-0 left-0 z-[10000]" />;
		bodyClasses.push(mobileMode ? 'pt-[55px]' : 'short:pt-15 pt-20');
	} else if (showTopNav) {
		guestNav = <TopNav />;
		bodyClasses.push('pt-[70px]');
	}

	const contentClasses = ['relative', 'w-full'];
	if (incognito) contentClasses.push('bg-white');
	if (!noPadding) {
		contentClasses.push('box-border', 'p-[30px]');
	}

	return (
		<div className="cd">
			<Toaster />
			<SolveSyncProvider showPill={!!me}>
				{guestNav}
				<div className={bodyClasses.join(' ')}>
					{nav}
					<div className={contentClasses.join(' ')}>{body}</div>
				</div>
			</SolveSyncProvider>
		</div>
	);
}
