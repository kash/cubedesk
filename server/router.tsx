import type {Request} from 'express';
import {setGeneral} from '@/actions/general';
import {
	getPageSources,
	loadPage,
	PageContext,
	RedirectPath,
	routes,
} from '@/components/layout/Routes';
import {PageRoutes} from '@/components/map-route';
import reducers from '@/reducers/reducers';
import {getClientEntryAssets, getClientFiles, hasClientManifest} from '@/server/client_assets';
import {ErrorCode} from '@/server/constants/errors';
import htmlTemplate, {
	APP_HTML_PLACEHOLDER,
	getAssetUri,
	HEAD_TAGS_PLACEHOLDER,
	PRELOAD_PLACEHOLDER,
	STATE_PLACEHOLDER,
} from '@/server/html_template';
import {initUserAccount} from '@/server/models/store';
import {practiceWorker} from '@/server/offline';
import {getDemoScramble, startDemoScrambles} from '@/server/services/demo-scrambles';
import {logger} from '@/server/services/logger';
import {createTRPCContext} from '@/server/trpc/context';
import {appRouter} from '@/server/trpc/router';
import {TRPCProvider} from '@/util/api';
import {TRPCError} from '@trpc/server';
import ReactDOM from 'react-dom/server';
import {Provider} from 'react-redux';
import {StaticRouter} from 'react-router-dom';
import {applyMiddleware, createStore} from 'redux';
import {thunk} from 'redux-thunk';

const HOISTED_HEAD_TAGS_PATTERN = /^(?:<title>.*?<\/title>|<(?:meta|link)\b[^>]*\/?>)+/;

function extractHeadTags(markup: string): {headTags: string; bodyMarkup: string} {
	const match = markup.match(HOISTED_HEAD_TAGS_PATTERN);
	if (!match) {
		return {headTags: '', bodyMarkup: markup};
	}

	return {
		headTags: match[0],
		bodyMarkup: markup.slice(match[0].length),
	};
}

function safeStringify(object) {
	return JSON.stringify(object)
		.replace(/<\/(script)/gi, '<\\/$1')
		.replace(/<!--/g, '<\\!--')
		.replace(/\u2028/g, '\\u2028')
		.replace(/\u2029/g, '\\u2029');
}

const isDev = (process.env.ENV || 'development') === 'development';
const distBase = process.env.DIST_BASE_URI || '';

const PLACEHOLDER_PATTERN = new RegExp(
	[STATE_PLACEHOLDER, PRELOAD_PLACEHOLDER, HEAD_TAGS_PLACEHOLDER, APP_HTML_PLACEHOLDER].join('|'),
	'g',
);

let pageTemplate: string | null = null;

// The React markup, state and head tags are filled in after minifying. Minifying the markup itself collapses
// whitespace-only text nodes, so it no longer matches the client render and hydration fails.
function getPageTemplate(): string {
	if (pageTemplate === null) {
		const entry = getClientEntryAssets();
		pageTemplate = htmlTemplate({
			distBase,
			resourceBase: process.env.RESOURCES_BASE_URI || '',
			jsFile: entry?.jsFile || '',
			cssFiles: entry?.cssFiles || [],
		})
			.replace(/>\s+</g, '><')
			.replace(/\n\s+/g, '\n')
			.trim();
	}

	return pageTemplate;
}

const preloadLinksByPage = new Map<PageContext, string>();

function getPreloadLinks(page: PageContext): string {
	let links = preloadLinksByPage.get(page);
	if (links === undefined) {
		const entry = getClientEntryAssets();
		const files = entry
			? [entry.jsFile, ...getClientFiles(getPageSources(page), 'preload')]
			: [];
		links = files
			.map((file) => `<link rel="modulepreload" href="${getAssetUri(distBase, file)}">`)
			.join('');
		preloadLinksByPage.set(page, links);
	}

	return links;
}

async function renderFullPage(page: PageContext, html: string, headTags: string, preloadedState) {
	let cleanState = JSON.stringify(preloadedState).replace(/</g, '\\u003c');
	cleanState = safeStringify(cleanState);

	const fallbackTitle =
		headTags.includes('<title') || (isDev && !html) ? '' : '<title>CubeDesk</title>';
	const values: Record<string, string> = {
		[STATE_PLACEHOLDER]: cleanState,
		[PRELOAD_PLACEHOLDER]: getPreloadLinks(page),
		[HEAD_TAGS_PLACEHOLDER]: fallbackTitle + headTags,
		[APP_HTML_PLACEHOLDER]: html,
	};

	const template = getPageTemplate();
	return template.replace(PLACEHOLDER_PATTERN, (placeholder) => values[placeholder]);
}

async function createComponents(req, store, route: PageContext) {
	const demoHome = req.path === '/' && !store.getState().account.me;
	// Keep the development shell for other routes; the public demo and pages that render before the
	// app loads (e.g. profiles) render on the server in every environment so they're visible before
	// JavaScript loads.
	if (isDev && !demoHome && !route.renderBeforeAppLoad) {
		const preloaded = store.getState();
		return renderFullPage(route, '', '', preloaded);
	}

	if (demoHome) {
		store.dispatch({
			type: 'SET_TIMER_PARAM',
			payload: {params: {scramble: await getDemoScramble()}},
		});
	}

	// Pages are split into chunks; load this one's so it renders instead of suspending
	await loadPage(route);

	const staticRouter = (
		<StaticRouter location={req.url} context={{}}>
			<TRPCProvider>
				<Provider store={store}>
					<PageRoutes />
				</Provider>
			</TRPCProvider>
		</StaticRouter>
	);

	const markup = ReactDOM.renderToString(staticRouter);
	const {headTags, bodyMarkup} = extractHeadTags(markup);
	const preloaded = store.getState();

	return renderFullPage(route, bodyMarkup, headTags, preloaded);
}

function isPhoneRequest(req: Request) {
	const mobileHint = req.get('Sec-CH-UA-Mobile');
	if (mobileHint) {
		return mobileHint === '?1';
	}

	return /Mobi|iPhone|iPod/i.test(req.get('User-Agent') || '');
}

function appUseRouteForPage(routePath, route: PageContext) {
	global.app.all(routePath, async (req, res, next) => {
		const store = createStore(reducers, {}, applyMiddleware(thunk));
		if (isPhoneRequest(req)) {
			store.dispatch(setGeneral('mobile_mode', true));
			store.dispatch(setGeneral('force_nav_collapsed', true));
		}
		const prefetches = route.prefetchData || [];
		const me = await initUserAccount(store, req);

		// Redirect to /login if page is restricted and user is not logged in
		if (route.restricted && !me) {
			res.status(401).redirect('/login?redirect=' + encodeURIComponent(req.url));
			return;
		}

		// Redirect to home page if user is logged in and on login page
		if (me && (routePath === '/login' || routePath === '/signup')) {
			res.status(302).redirect('/');
			return;
		}

		let code = 200;
		try {
			if (prefetches.length) {
				const caller = appRouter.createCaller(await createTRPCContext({req, res}));
				await Promise.all(prefetches.map((f) => f(store, req, caller)));
			}
		} catch (e) {
			if (e instanceof TRPCError && e.code === ErrorCode.NOT_FOUND) {
				res.status(404).sendFile(`${__dirname}/resources/not_found.html`);
				return;
			}
		}

		// Initiates the whole store
		let html: string;
		try {
			html = await createComponents(req, store, route);
		} catch (error) {
			next(error);
			return;
		}

		if (!code) {
			code = 500;
			logger.warn('Invalid status code when trying to generate page', {
				path: routePath,
			});
		}

		if (route.noIndex || route.restricted || route.admin) {
			res.setHeader('X-Robots-Tag', 'noindex');
		}

		if (!res.headersSent) {
			res.status(code).send(html);
		}
	});
}

export function mapPathToPage() {
	if (!isDev && !hasClientManifest()) {
		throw new Error(
			'Client build manifest is missing. Run pnpm build before starting the server.',
		);
	}

	if (!isDev) {
		const paths = ['/', '/solves', '/stats', '/settings/timer'];
		const sources = routes.flatMap((route) =>
			!('redirect' in route) && paths.includes(route.path) ? getPageSources(route) : [],
		);
		const files = getClientFiles(sources, 'offline').map((file) => getAssetUri(distBase, file));
		const shell = getPageTemplate().replace(PLACEHOLDER_PATTERN, (key) =>
			key === STATE_PLACEHOLDER ? 'null' : '',
		);
		const worker = practiceWorker(files, shell, paths);
		global.app.get('/sw.js', (_req, res) => {
			res.set('Cache-Control', 'no-cache').type('application/javascript').send(worker);
		});
	}

	startDemoScrambles();

	global.app.get('/overlay', (_req, res) => {
		const entry = 'client/overlay.ts';
		const script = isDev
			? '/' + entry
			: getAssetUri(distBase, getClientEntryAssets(entry)!.jsFile);
		res.send(`<!doctype html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta name="robots" content="noindex">
	<meta name="referrer" content="no-referrer">
	<title>CubeDesk stream timer</title>
	<style>
		body { margin: 0; overflow: hidden; display: grid; place-items: center; height: 100vh; background: transparent }
		main { text-align: center; white-space: nowrap; font: bold min(5vw, 16vh)/1.2 monospace; font-variant-numeric: tabular-nums; color: white }
		output { display: block; font-size: min(19vw, 68vh); line-height: 1.08 }
		div { display: flex; justify-content: center; gap: 1em }
		span:empty, output:empty + div { display: none }
		.shadow > * { text-shadow: 0 0.04em 0.12em #000c, 0 0 0.04em #0009 }
	</style>
</head>
<body>
	<main>
		<output></output>
		<div><span id="ao5"></span><span id="ao12"></span></div>
	</main>
	<script type="module" src="${script}"></script>
</body>
</html>`);
	});

	for (const route of routes) {
		const routePath = route.path.replace(/\s/g, '');
		if ('redirect' in route && route.redirect) {
			redirectPage(routePath, route);
			continue;
		}

		appUseRouteForPage(routePath, route as PageContext);
	}
}

function redirectPage(routePath: string, route: RedirectPath) {
	global.app.get(routePath, (req, res) => {
		if (typeof route.redirect === 'function') {
			const queryStart = req.url.indexOf('?');
			const search = queryStart === -1 ? '' : req.url.slice(queryStart);
			return res.redirect(
				route.status,
				route.redirect({pathname: req.path, search, hash: ''}),
			);
		}

		let redirect = route.redirect;
		const keys = Object.keys(req.params);
		for (const key of keys) {
			redirect = redirect.replace(`:${key}`, req.params[key]);
		}

		res.redirect(route.status, redirect);
	});
}
