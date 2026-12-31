import 'dotenv/config';
import {getPrisma} from '@/server/database';
import {initSocket} from '@/server/match/init';
import {moderationRoute} from '@/server/mcp/route';
import {parseRequestBody} from '@/server/middlewares/request_body';
import {exposeResourcesForSearchEngines} from '@/server/middlewares/search_engines';
import {mapPathToPage} from '@/server/router';
import {initCronJobs} from '@/server/services/cron';
import {initDiscordBot} from '@/server/services/discord_bot';
import {reportError} from '@/server/services/errors';
import {initLogger, logger} from '@/server/services/logger';
import {initRedisClient} from '@/server/services/redis';
import {createTRPCContext} from '@/server/trpc/context';
import {appRouter} from '@/server/trpc/router';
import {initLLStates} from '@/server/util/solve/ll_states';
import * as Sentry from '@sentry/node';
import {createExpressMiddleware} from '@trpc/server/adapters/express';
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

app.get('/.well-known/apple-app-site-association', (_req, res) => {
	const prefix = process.env.IOS_APP_ID_PREFIX;
	const apps = prefix && /^[A-Z0-9]{10}$/.test(prefix) ? [`${prefix}.io.cubedesk.ios`] : [];
	res.json({webcredentials: {apps}});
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
app.use(cookieParser());
app.use('/mcp/moderation', moderationRoute);
app.use(parseRequestBody);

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
	if (process.env.ALGORITHM_SCHEMA_VERSION === 'bridge') {
		const [access] = await getPrisma().$queryRaw<{ready: boolean}[]>`
			SELECT bool_and(has_table_privilege(relation, privilege)) AS ready
			FROM unnest(ARRAY[
				'bridge_solve', 'bridge_trainer_algorithm', 'bridge_trainer_catalog_state',
				'bridge_trainer_favorite', 'bridge_trainer_progress', 'bridge_trainer_solution',
				'bridge_custom_trainer', 'bridge_custom_trainer_like', 'bridge_custom_trainer_download'
			]) AS relations(relation)
			CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE']) AS privileges(privilege)
		`;
		if (!access.ready) throw new Error('Insufficient access to the algorithm bridge');
	}

	const server = createServer();

	app.use(
		'/trpc',
		createExpressMiddleware({
			router: appRouter,
			createContext: createTRPCContext,
			responseMeta({paths, type, errors}) {
				// The algorithm catalog is the same for everyone and rarely changes. The client requests it on its own
				// (unbatched) so the URL is stable and the browser can reuse it.
				if (
					type === 'query' &&
					!errors.length &&
					paths?.length === 1 &&
					(paths[0] === 'trainer.algorithms' || paths[0] === 'algorithms.catalog')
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
		void initDiscordBot();
	} catch (e) {
		logger.error('Could not initiate critical service', {
			error: e,
		});
	}
})();
