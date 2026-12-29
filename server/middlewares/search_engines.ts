import type {Response} from 'express';
import {getSitemapIndexXml, getSiteSitemapXml} from '@/server/services/sitemap';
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
	exposePublicFile('/robots.txt', 'robots.txt');
	if ((process.env.ENV || 'development') === 'development') {
		global.app.get('/sitemap.xml', (_req, res) => {
			res.type('xml').send(getSitemapIndexXml(['sitemap_site.xml']));
		});
		global.app.get('/sitemap_site.xml', (_req, res, next) => {
			getSiteSitemapXml()
				.then((xml) => res.type('xml').send(xml))
				.catch(next);
		});
	} else {
		global.app.get(/^\/sitemap(?:_site|_\d+)?\.xml$/, (req, res, next) =>
			proxy(`https://cdn.cubedesk.io/site/sitemaps${req.path}`, res).catch(next),
		);
	}
	exposePublicFile('/llms.txt', 'llms.txt');
	exposePublicFile('/favicon.ico', 'images/branding/favicon.ico');
}
