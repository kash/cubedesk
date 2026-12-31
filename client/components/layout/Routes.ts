import type {PrefetchData} from '@/util/ssr_prefetch';
import {
	prefetchAlgorithmCatalog,
	prefetchAlgorithmSet,
} from '@/components/algorithms/algorithm-data';
import {DOC_PAGES} from '@/components/docs/doc-pages';
import App from '@/components/layout/App';
import {isLazyPage, lazyPage} from '@/components/layout/lazy-page';
import {
	DAILY_PATH,
	ELIMINATION_PATH,
	getChallengeLink,
	getMatchPath,
	getMatchSharePath,
	PLAY_PATH,
} from '@/components/play/helpers/links';
import {prefetchProfileData} from '@/components/profile/profile-data';
import {prefetchSharedRecap} from '@/components/recap/recap-data';
import {prefetchSolveData} from '@/components/solve-page/solve-data';
import {
	ALGORITHM_CASE_ROUTE,
	ALGORITHM_DRILL_ROUTE,
	ALGORITHM_SET_ROUTE,
	ALGORITHMS_PATH,
	getAlgorithmGroupAnchor,
	getAlgorithmPath,
	LEGACY_ZBLL_GROUPS,
	ZBLL_SET,
} from '@/shared/algorithms/sets';
import {matchPath} from 'react-router-dom';

// Every page is split into its own chunk so a visit only downloads the code for the page it shows
const Account = lazyPage(
	() => import('@/components/account/Account'),
	'client/components/account/Account',
);
const DangerZone = lazyPage(
	() => import('@/components/account/DangerZone'),
	'client/components/account/DangerZone',
);
const LinkedAccounts = lazyPage(
	() => import('@/components/account/linked-accounts/LinkedAccounts'),
	'client/components/account/linked-accounts/LinkedAccounts',
);
const NotificationPreferences = lazyPage(
	() => import('@/components/account/NotificationPreferences'),
	'client/components/account/NotificationPreferences',
);
const Password = lazyPage(
	() => import('@/components/account/Password'),
	'client/components/account/Password',
);
const PersonalInfo = lazyPage(
	() => import('@/components/account/PersonalInfo'),
	'client/components/account/PersonalInfo',
);
const Admin = lazyPage(() => import('@/components/admin/Admin'), 'client/components/admin/Admin');
const AdminMetrics = lazyPage(
	() => import('@/components/admin/AdminMetrics'),
	'client/components/admin/AdminMetrics',
);
const AdminDuels = lazyPage(
	() => import('@/components/admin/AdminDuels'),
	'client/components/admin/AdminDuels',
);
const AdminAlgorithms = lazyPage(
	() => import('@/components/admin/AdminAlgorithms'),
	'client/components/admin/AdminAlgorithms',
);
const AdminUsers = lazyPage(
	() => import('@/components/admin/AdminUsers'),
	'client/components/admin/AdminUsers',
);
const Reports = lazyPage(
	() => import('@/components/admin/reports/Reports'),
	'client/components/admin/reports/Reports',
);
const Community = lazyPage(
	() => import('@/components/community/Community'),
	'client/components/community/Community',
);
const EloBoard = lazyPage(
	() => import('@/components/community/EloBoard'),
	'client/components/community/EloBoard',
);
const Friends = lazyPage(
	() => import('@/components/community/Friends'),
	'client/components/community/Friends',
);
const DocsLayout = lazyPage(
	() => import('@/components/docs/DocsLayout'),
	'client/components/docs/DocsLayout',
);
const ForceSignOut = lazyPage(
	() => import('@/components/login/ForceSignOut'),
	'client/components/login/ForceSignOut',
);
const LoginWrapper = lazyPage(
	() => import('@/components/login/LoginWrapper'),
	'client/components/login/LoginWrapper',
);
const OAuthService = lazyPage(
	() => import('@/components/oauth/OAuthService'),
	'client/components/oauth/OAuthService',
);
const Challenge = lazyPage(
	() => import('@/components/play/challenge/Challenge'),
	'client/components/play/challenge/Challenge',
);
const DailyScramble = lazyPage(
	() => import('@/components/play/daily/DailyScramble'),
	'client/components/play/daily/DailyScramble',
);
const Elimination = lazyPage(
	() => import('@/components/play/logic/Elimination'),
	'client/components/play/logic/Elimination',
);
const HeadToHead = lazyPage(
	() => import('@/components/play/logic/HeadToHead'),
	'client/components/play/logic/HeadToHead',
);
const Play = lazyPage(() => import('@/components/play/Play'), 'client/components/play/Play');
const PlayWrapper = lazyPage(
	() => import('@/components/play/PlayWrapper'),
	'client/components/play/PlayWrapper',
);
const Profile = lazyPage(
	() => import('@/components/profile/Profile'),
	'client/components/profile/Profile',
);
const RecapShared = lazyPage(
	() => import('@/components/recap/RecapShared'),
	'client/components/recap/RecapShared',
);
const Appearance = lazyPage(
	() => import('@/components/settings/appearance/Appearance'),
	'client/components/settings/appearance/Appearance',
);
const DataSettings = lazyPage(
	() => import('@/components/settings/data/import-data/DataSettings'),
	'client/components/settings/data/import-data/DataSettings',
);
const Settings = lazyPage(
	() => import('@/components/settings/Settings'),
	'client/components/settings/Settings',
);
const TimerSettings = lazyPage(
	() => import('@/components/settings/timer/TimerSettings'),
	'client/components/settings/timer/TimerSettings',
);
const SolvePage = lazyPage(
	() => import('@/components/solve-page/SolvePage'),
	'client/components/solve-page/SolvePage',
);
const Solves = lazyPage(
	() => import('@/components/solves/SolvesList'),
	'client/components/solves/SolvesList',
);
const Stats = lazyPage(() => import('@/components/stats/Stats'), 'client/components/stats/Stats');
const DefaultTimer = lazyPage(
	() => import('@/components/timer/DefaultTimer'),
	'client/components/timer/DefaultTimer',
);
const AlgorithmCasePage = lazyPage(
	() => import('@/components/algorithms/AlgorithmCasePage'),
	'client/components/algorithms/AlgorithmCasePage',
);
const AlgorithmSet = lazyPage(
	() => import('@/components/algorithms/AlgorithmSet'),
	'client/components/algorithms/AlgorithmSet',
);
const AlgorithmsHome = lazyPage(
	() => import('@/components/algorithms/AlgorithmsHome'),
	'client/components/algorithms/AlgorithmsHome',
);
const UnsubEmails = lazyPage(
	() => import('@/components/unsub/UnsubEmails'),
	'client/components/unsub/UnsubEmails',
);

interface PageOptions {
	restricted: boolean;
	standalone: boolean;
	admin: boolean;
	hideTopNav: boolean;
	noPadding: boolean;
	noIndex: boolean;
	// Render the page right away, on the server and before the app's local data (solves, settings) loads
	renderBeforeAppLoad: boolean;
	prefetchData?: PrefetchData[];
}

export interface PageContext extends PageOptions {
	path: string;
	grandparent: any;
	parent: any;
	child: any;
}

export interface RedirectPath {
	path: string;
	redirect: string | ((location: {pathname: string; search: string; hash: string}) => string);
	status: 301 | 302;
}

function route(
	path: string,
	grandparent: any,
	parent: any,
	child: any,
	restricted = true,
	standalone = false, // Standalone means that it wont be wrapped around the <Wrapper> class
	admin = false,
	hideTopNav = false,
	noPadding = false,
	prefetchData: PrefetchData[] = [],
): PageContext {
	return {
		path,
		grandparent,
		parent,
		child,
		restricted,
		standalone,
		admin,
		hideTopNav,
		noPadding,
		noIndex: false,
		renderBeforeAppLoad: false,
		prefetchData,
	};
}

// Personal or utility pages that shouldn't show up in search results
function noIndex(page: PageContext): PageContext {
	return {...page, noIndex: true};
}

// Public pages that don't need the app's local data. They're fully server-rendered and show up immediately
function renderBeforeAppLoad(page: PageContext): PageContext {
	return {...page, renderBeforeAppLoad: true};
}

function routeRedirect(path: string, redirect: string, status: 301 | 302 = 302): RedirectPath {
	return {
		path,
		redirect,
		status,
	};
}

function algorithmRedirect(path: string, target?: string, status: 301 | 302 = 301): RedirectPath {
	return {
		path,
		status,
		redirect: ({pathname, search, hash}) => {
			const destination = target ?? ALGORITHMS_PATH + pathname.slice('/trainer'.length);
			const [url, group] = destination.split('#');
			return url + search + (group ? `#${group}` : hash);
		},
	};
}

const playMatchPath = getMatchPath(':linkCode');

// Order by importance (at least the public routes)
export const routes: (PageContext | RedirectPath)[] = [
	// Main tabs
	route('/', null, App, DefaultTimer, false, false, false, false, true),
	...DOC_PAGES.map((page) =>
		route(page.path, App, DocsLayout, page.component, false, true, false, true),
	),
	route('/signup', null, App, LoginWrapper, false, true, false, true),
	route('/login', null, App, LoginWrapper, false, true, false, true),
	noIndex(route('/forgot', null, App, LoginWrapper, false, true, false, true)),
	noIndex(route('/solves', null, App, Solves, false)),
	noIndex(route('/stats', null, App, Stats, false)),
	noIndex(route('/force-log-out', null, App, ForceSignOut, false, true, false, true)),

	// Settings
	noIndex(route('/settings/timer', App, Settings, TimerSettings, false)),
	noIndex(route('/settings/appearance', App, Settings, Appearance, false)),
	noIndex(route('/settings/data', App, Settings, DataSettings, false)),

	// Public
	route('/solve/:shareCode', null, App, SolvePage, false, false, false, false, false, [
		prefetchSolveData,
	]),
	renderBeforeAppLoad(
		route('/user/:username', null, App, Profile, false, false, false, false, false, [
			prefetchProfileData,
		]),
	),
	noIndex(
		renderBeforeAppLoad(
			route('/recap/:code', null, App, RecapShared, false, true, false, true, false, [
				prefetchSharedRecap,
			]),
		),
	),
	noIndex(route('/unsub-emails', null, App, UnsubEmails, false, true, false, true, false)),

	// Algorithms
	renderBeforeAppLoad(
		route(ALGORITHMS_PATH, null, App, AlgorithmsHome, false, false, false, false, false, [
			prefetchAlgorithmCatalog,
		]),
	),
	...Object.entries(LEGACY_ZBLL_GROUPS).flatMap(([algoType, groupName]) => {
		const target = `${getAlgorithmPath('333', ZBLL_SET)}#${getAlgorithmGroupAnchor(groupName)}`;
		return [
			algorithmRedirect(`/trainer/333/${algoType}`, target),
			algorithmRedirect(getAlgorithmPath('333', algoType), target),
		];
	}),
	renderBeforeAppLoad(
		route(ALGORITHM_SET_ROUTE, null, App, AlgorithmSet, false, false, false, false, false, [
			prefetchAlgorithmSet,
		]),
	),
	renderBeforeAppLoad(
		route(
			ALGORITHM_CASE_ROUTE,
			null,
			App,
			AlgorithmCasePage,
			false,
			false,
			false,
			false,
			false,
			[prefetchAlgorithmSet],
		),
	),
	noIndex(
		route(ALGORITHM_DRILL_ROUTE, null, App, AlgorithmCasePage, false, false, false, true, true),
	),

	// Account
	route('/account/personal-info', App, Account, PersonalInfo),
	route('/account/danger-zone', App, Account, DangerZone),
	route('/account/password', App, Account, Password),
	route('/account/linked-accounts', App, Account, LinkedAccounts),
	route('/account/notifications', App, Account, NotificationPreferences),

	// Community
	route('/community/leaderboards', App, Community, EloBoard, false),
	route('/community/friends/list', App, Community, Friends),
	route('/community/friends/received', App, Community, Friends),
	route('/community/friends/sent', App, Community, Friends),

	// Play
	route(PLAY_PATH, null, App, Play, false),
	route(DAILY_PATH, null, App, DailyScramble),
	noIndex(route(getChallengeLink(':id'), null, App, Challenge, false)),
	route(ELIMINATION_PATH, App, PlayWrapper, Elimination),
	routeRedirect(`${ELIMINATION_PATH}/:linkCode`, ELIMINATION_PATH, 301),
	routeRedirect('/play/head-to-head', PLAY_PATH, 301),
	routeRedirect('/play/head-to-head/:linkCode', playMatchPath, 301),
	noIndex(route(playMatchPath, App, PlayWrapper, HeadToHead, false)),

	// Admin
	route('/admin/1v1', App, Admin, AdminDuels, true, false, true),
	route('/admin/metrics', App, Admin, AdminMetrics, true, false, true),
	route('/admin/reports', App, Admin, Reports, true, false, true),
	route('/admin/users', App, Admin, AdminUsers, true, false, true),
	route('/admin/algorithms', App, Admin, AdminAlgorithms, true, false, true),

	// OAuth
	route('/oauth/:integrationType', null, App, OAuthService, true, true, false, true),

	// Redirects
	routeRedirect('/sessions', '/solves', 301),
	algorithmRedirect('/trainer', ALGORITHMS_PATH, 302),
	algorithmRedirect('/trainer/:eventType/:algoType'),
	algorithmRedirect('/trainer/:eventType/:algoType/:caseId'),
	algorithmRedirect('/trainer/:eventType/:algoType/:caseId/drill'),
	algorithmRedirect('/trainer/public-trainers', ALGORITHMS_PATH),
	algorithmRedirect('/trainer-3_oll', getAlgorithmPath('333', 'OLL')),
	algorithmRedirect('/admin/trainer', '/admin/algorithms'),
	routeRedirect('/p/e-:linkCode', ELIMINATION_PATH, 301),
	routeRedirect(getMatchSharePath(':linkCode'), playMatchPath),
	routeRedirect('/m/elimination/:linkCode', ELIMINATION_PATH, 301),
	routeRedirect('/m/head-to-head/:linkCode', playMatchPath, 301),
	routeRedirect('/settings', '/settings/timer'),
	routeRedirect('/account', '/account/personal-info'),
	routeRedirect('/timer', '/', 301),
	routeRedirect('/home', '/', 301),
	routeRedirect('/demo', '/', 301),
	routeRedirect('/community/friends', '/community/friends/list'),
	routeRedirect('/community', '/community/leaderboards'),
	routeRedirect('/admin', '/admin/metrics'),
];

export function findPage(pathname: string): PageContext | undefined {
	const route = routes.find((page) => matchPath(pathname, {path: page.path, exact: true}));
	return route && !('redirect' in route) ? route : undefined;
}

// Loads the code for every component of a page, so it renders without suspending
function getLazyComponents(page: PageContext) {
	return [page.grandparent, page.parent, page.child].filter(isLazyPage);
}

export async function loadPage(page: PageContext) {
	await Promise.all(getLazyComponents(page).map((component) => component.load()));
}

export function isPageLoaded(page: PageContext) {
	return getLazyComponents(page).every((component) => component.isLoaded());
}

export async function preloadPages(pages: PageContext[]) {
	for (const page of pages) {
		await loadPage(page).catch(() => undefined);
	}
}

export function getPageSources(page: PageContext): string[] {
	return getLazyComponents(page).map((component) => component.source);
}
