import ErrorBoundary from '@/components/common/ErrorBoundary';
import {findPage, loadPage} from '@/components/layout/Routes';
import {setStore} from '@/components/store';
import {getPracticeState} from '@/db/persist/offline';
import reducers from '@/reducers/reducers';
import {TRPCProvider} from '@/util/api';
import {initAccountSession} from '@/util/auth/session';
import {hasFrameFromBundle, initSentry} from '@/util/sentry';
import {initThemeFromLocalStorage} from '@/util/themes/theme_init';
import {checkSession} from '@/util/trpc';
import {onlineManager} from '@tanstack/react-query';
import {createRoot, hydrateRoot} from 'react-dom/client';
import {Provider} from 'react-redux';
import {BrowserRouter} from 'react-router-dom';
import {applyMiddleware, createStore} from 'redux';
import '@/styles/index.css';
import {thunk} from 'redux-thunk';

onlineManager.setOnline(navigator.onLine);
const preloadedState = window.__STORE__ ? JSON.parse(window.__STORE__) : getPracticeState();
if (process.env.ENV !== 'development' && 'serviceWorker' in navigator && window.__STORE__) {
	void navigator.serviceWorker.register('/sw.js').catch((error) => {
		console.warn('Offline practice is unavailable', error);
	});
}
initThemeFromLocalStorage(preloadedState?.account?.me?.id);
const store = createStore(reducers, preloadedState, applyMiddleware(thunk));

setStore(store);
initAccountSession(preloadedState?.account?.me?.id);
window.addEventListener('online', checkSession);
window.addEventListener('pageshow', (event) => {
	if (event.persisted) checkSession();
});
document.addEventListener('visibilitychange', () => {
	if (document.visibilityState === 'visible') checkSession();
});

delete window.__STORE__;

import {PageRoutes} from '@/components/map-route';

if (process.env.ENV !== 'development') {
	const bundleUrl = new URL(process.env.DIST_BASE_URI!, window.location.href).href;
	initSentry({
		dsn: 'https://feee16c821834f408ae2453577b10f9e@o637154.ingest.sentry.io/5756098',
		release: process.env.RELEASE_NAME,
		environment: process.env.ENV,
		tracesSampleRate: 0.1,
		ignoreErrors: [
			'Failed to fetch',
			'Load failed',
			'NetworkError when attempting to fetch resource',
			'The string did not match the expected pattern',
			'The node to be removed is not a child of this node',
			'The request is not allowed by the user agent or the platform in the current context',
		],
		beforeSend: (event) => (hasFrameFromBundle(event, bundleUrl) ? event : null),
	});
}

const appNode = document.getElementById('app')!;

const tree = (
	<TRPCProvider>
		<Provider store={store as any}>
			<BrowserRouter>
				<ErrorBoundary>
					<PageRoutes />
				</ErrorBoundary>
			</BrowserRouter>
		</Provider>
	</TRPCProvider>
);

async function start() {
	// Load the current page's chunk first so the first render matches the server markup
	const page = findPage(window.location.pathname);
	if (page) {
		await loadPage(page).catch((error) => console.error('Could not load page', error));
	}

	// Hydrate server-rendered pages, including the demo homepage in development.
	if (!appNode.hasChildNodes()) {
		createRoot(appNode).render(tree);
	} else {
		hydrateRoot(appNode, tree);
	}
}

start();
