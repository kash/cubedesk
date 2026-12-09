import 'dotenv/config';
import {initSocket} from '@/server/match/init';
import {exposeResourcesForSearchEngines} from '@/server/middlewares/search_engines';
import {mapPathToPage} from '@/server/router';
import {initCronJobs} from '@/server/services/cron';
import {reportError} from '@/server/services/errors';
import {initLogger, logger} from '@/server/services/logger';
import {initRedisClient} from '@/server/services/redis';
import {createTRPCContext} from '@/server/trpc/context';
import {appRouter} from '@/server/trpc/router';
import {initLLStates} from '@/server/util/solve/ll_states';
import * as Sentry from '@sentry/node';
import {createExpressMiddleware} from '@trpc/server/adapters/express';
import bodyParser from 'body-parser';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import fs from 'fs';
import http from 'http';
import https from 'https';
import {styleText} from 'util';

// initPrisma();

const port = process.env.PORT || 3000;
const env = process.env.ENV || 'development';
const isDev = env === 'development';

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
BigInt.prototype.toJSON = function () {
	return this.toString();
};

const app = express();
global.app = app;

// Load balancer and CI smoke-test probe; registered first so it skips all other middleware
app.get('/health', (_req, res) => {
	res.sendStatus(200);
});

async function setupViteMiddleware(server: http.Server | https.Server) {
	if (!isDev) {
		return;
	}

	const {createServer: createViteServer} = await import('vite');
	const vite = await createViteServer({
		appType: 'custom',
		server: {middlewareMode: true, hmr: {server}},
	});

	app.use(vite.middlewares);
}

function setupNotFoundHandler() {
	app.use((req, res, next) => {
		if (req.path.startsWith('/trpc')) {
			return next();
		}

		res.status(404).sendFile(`${__dirname}/resources/not_found.html`);
	});
}

process.once('SIGUSR2', () => {
	process.kill(process.pid, 'SIGUSR2');
});

process.on('SIGINT', () => {
	process.kill(process.pid, 'SIGINT');
});

// Initialize logging
initLogger();

// Pages and tRPC responses (solve lists of heavy users can be tens of megabytes of repetitive JSON)
app.use(compression());
const LARGE_BODY_PROCEDURES = [
	'imports.',
	'profile.upload',
	'timerBackground.',
	'bulkActions.',
	'adminTrainer.',
];
const largeJsonParser = bodyParser.json({limit: '200mb', inflate: false});
const defaultJsonParser = bodyParser.json({limit: '10mb', inflate: false});
app.use((req, res, next) => {
	const acceptsLargeBody =
		req.path.startsWith('/trpc/') &&
		LARGE_BODY_PROCEDURES.some((name) => req.path.includes(name));
	return (acceptsLargeBody ? largeJsonParser : defaultJsonParser)(req, res, next);
});
app.use(cookieParser());

exposeResourcesForSearchEngines();

app.use((req, res, next) => {
	req.headers.origin = req.headers.origin || req.headers.host;
	next();
});

if (isDev) {
	app.use('/public', express.static(`${__dirname}/../public`));
}

process.on('SIGINT', () => process.exit(1));
process.on('SIGTERM', () => process.exit());

app.set('port', port);

global.siteUrl = process.env.BASE_URI;

const sentryDsn = process.env.SENTRY_DSN;
if (!isDev && sentryDsn) {
	Sentry.init({
		dsn: sentryDsn,
		release: process.env.RELEASE_NAME,
		tracesSampler: ({normalizedRequest, inheritOrSampleWith}) => {
			const path = normalizedRequest?.url && URL.parse(normalizedRequest.url)?.pathname;
			if (!path || path === '/health' || path.startsWith('/socket.io')) {
				return 0;
			}
			return inheritOrSampleWith(0.1);
		},
		environment: env,
	});
}

process.on('unhandledRejection', (reason) => {
	reportError('Unhandled promise rejection', reason);
});

function createServer() {
	if (isDev && process.env.HTTPS === 'true') {
		const options = {
			key: fs.readFileSync('./certs/server.key'),
			cert: fs.readFileSync('./certs/server.cert'),
		};

		return https.createServer(options, app);
	}

	return http.createServer(app);
}

(async () => {
	const server = createServer();

	app.use(
		'/trpc',
		createExpressMiddleware({
			router: appRouter,
			createContext: createTRPCContext,
			responseMeta({paths, type, errors}) {
				// The trainer catalog is the same for everyone and rarely changes. The client requests it on its own
				// (unbatched) so the URL is stable and the browser can reuse it.
				if (
					type === 'query' &&
					!errors.length &&
					paths?.length === 1 &&
					paths[0] === 'trainer.algorithms'
				) {
					return {
						headers: {
							'cache-control': 'private, max-age=3600, stale-while-revalidate=604800',
						},
					};
				}

				return {};
			},
		}),
	);

	// Setup code
	initLLStates();

	await setupViteMiddleware(server);
	mapPathToPage();
	setupNotFoundHandler();

	server.listen(port, () => console.info(styleText('magenta', `Listening on port ${port}!`)));

	// Initiate services
	try {
		await initRedisClient();
		initCronJobs();
		initSocket(server);
	} catch (e) {
		logger.error('Could not initiate critical service', {
			error: e,
		});
	}
})();
