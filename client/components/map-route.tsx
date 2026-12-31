import {
	findPage,
	isPageLoaded,
	loadPage,
	PageContext,
	preloadPages,
	routes,
} from '@/components/layout/Routes';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useMe} from '@/util/hooks/useMe';
import {useOnline} from '@/util/hooks/useOnline';
import {toastError} from '@/util/toast';
import {whenIdle} from '@/util/when_idle';
import React, {useEffect, useState} from 'react';
import {
	generatePath,
	matchPath,
	Redirect,
	Route,
	RouteComponentProps,
	useHistory,
	useLocation,
} from 'react-router-dom';

let pagesPreloaded = false;

function renderPage(page: PageContext, routeProps: RouteComponentProps) {
	const {grandparent: GrandParent, parent: Parent, child: Child} = page;
	const passProps = {...routeProps, ...page};

	if (GrandParent) {
		return (
			<GrandParent {...passProps}>
				<Parent key={page.path} {...passProps}>
					{Child ? <Child {...passProps} /> : null}
				</Parent>
			</GrandParent>
		);
	}

	return (
		<Parent {...passProps}>{Child ? <Child key={page.path} {...passProps} /> : null}</Parent>
	);
}

function usePreloadPages(page: PageContext | undefined) {
	const me = useMe();
	const appLoaded = useGeneral('app_loaded');
	const online = useOnline();
	const inApp = !!page && !page.standalone && (!!me || !page.renderBeforeAppLoad);

	useEffect(() => {
		if (pagesPreloaded || !appLoaded || !inApp || !online) {
			return;
		}
		pagesPreloaded = true;

		const pages = routes.filter(
			(route): route is PageContext =>
				!('redirect' in route) &&
				!route.standalone &&
				(!route.restricted || !!me) &&
				(!route.admin || !!me?.admin),
		);

		whenIdle(() => preloadPages(pages), 5000);
	}, [appLoaded, inApp, me, online]);
}

export function PageRoutes() {
	const location = useLocation();
	const history = useHistory();
	const [shownLocation, setShownLocation] = useState(location);

	const nextPage = findPage(location.pathname);
	const waiting = shownLocation !== location && !!nextPage && !isPageLoaded(nextPage);

	if (!waiting && nextPage && shownLocation !== location) {
		setShownLocation(location);
	}

	useEffect(() => {
		if (!waiting || !nextPage) {
			return;
		}

		let cancelled = false;
		loadPage(nextPage).then(
			() => {
				if (!cancelled) setShownLocation(location);
			},
			() => {
				if (cancelled) return;
				toastError('Connect to the internet to open this page.');
				history.replace(shownLocation);
			},
		);

		return () => {
			cancelled = true;
		};
	}, [waiting, nextPage, location, history, shownLocation]);

	const current = waiting ? shownLocation : location;
	usePreloadPages(findPage(current.pathname));

	for (const route of routes) {
		const match = matchPath(current.pathname, {path: route.path, exact: true});
		if (!match) {
			continue;
		}

		if ('redirect' in route) {
			const to =
				typeof route.redirect === 'function'
					? route.redirect(current)
					: generatePath(route.redirect, match.params);
			return <Redirect to={to} />;
		}

		return (
			<Route
				location={current}
				path={route.path}
				exact
				render={(props) => renderPage(route, props)}
			/>
		);
	}

	return null;
}
