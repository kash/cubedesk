import type {Response} from 'express';
import path from 'node:path';
import {Readable} from 'stream';

async function proxy(url: string, res: Response) {
	const response = await fetch(url);

	if (!response.ok || !response.body) {
		res.sendStatus(response.status || 502);
		return;
	}

	for (const header of ['content-type', 'cache-control', 'etag', 'last-modified']) {
		const value = response.headers.get(header);
		if (value) {
			res.setHeader(header, value);
		}
	}

	Readable.fromWeb(response.body as any).pipe(res);
}

function exposePublicFile(route: string, file: string) {
	global.app.get(route, (req, res) => {
		if ((process.env.ENV || 'development') === 'development') {
			res.sendFile(path.resolve(__dirname, '../../public', file));
			return;
		}
		const resourceBase = process.env.RESOURCES_BASE_URI || 'https://cdn.cubedesk.io/static';
		proxy(`${resourceBase.replace(/\/$/, '')}/${file}`, res);
	});
}

export function exposeResourcesForSearchEngines() {
	global.app.get('/robots.txt', (req, res) => {
		proxy('https://cdn.cubedesk.io/static/robots.txt', res);
	});
	global.app.get('/sitemap.xml', (req, res) => {
		proxy('https://cdn.cubedesk.io/site/sitemaps/sitemap.xml', res);
	});
	exposePublicFile('/llms.txt', 'llms.txt');
	exposePublicFile('/favicon.ico', 'images/branding/favicon.ico');
}
