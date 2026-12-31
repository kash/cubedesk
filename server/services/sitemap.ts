import {routes} from '@/components/layout/Routes';
import {getPrisma} from '@/server/database';
import {fetchAlgorithms} from '@/server/models/algorithms/fetch';
import {invalidateCloudFrontCache} from '@/server/services/cloudfront';
import {logger} from '@/server/services/logger';
import {
	acquireRedisLock,
	createRedisKey,
	getValueFromRedis,
	RedisNamespace,
	setKeyInRedis,
} from '@/server/services/redis';
import {deleteObject, listObjectKeys, uploadObject} from '@/server/services/storage';
import {getAlgorithmCasePath, getAlgorithmSets} from '@/shared/algorithms/sets';
import {basename} from 'node:path';
import process from 'process';

const SITEMAP_REDIS_KEY = createRedisKey(RedisNamespace.SITEMAP);
const PUBLISHED_KEY = createRedisKey(RedisNamespace.SITEMAP, 'published');
const SITEMAP_INTERVAL_MS = 4 * 60 * 60 * 1000;
const LEASE_MS = 10 * 60 * 1000;
const BATCH_SIZE = 500;
const SITEMAP_S3_PATH = 'site/sitemaps';

interface SiteMapUrl {
	location: string;
	changeFrequency?: 'hourly' | 'daily' | 'weekly' | 'monthly';
	priority?: number;
}

type ProfileWithUser = Awaited<ReturnType<typeof fetchUserProfiles>>[number];

export async function refreshPendingSiteMap() {
	try {
		await initSiteMapGeneration();
	} catch (error) {
		logger.error('Could not publish pending sitemap changes', {error});
	}
}

export async function initSiteMapGeneration() {
	if (process.env.ENV !== 'production') return;
	let lock = await acquireRedisLock(SITEMAP_REDIS_KEY, LEASE_MS);
	if (!lock) return;

	const checkLease = async () => {
		if (lock && lock.expiration - Date.now() < 60_000) lock = await lock.extend(LEASE_MS);
	};

	try {
		const started = Date.now();
		const totals = await getPrisma().adminSolveTotals.findUnique({
			where: {id: 1},
			select: {revision: true},
		});
		const revision = totals?.revision ?? 0;
		const state = await getValueFromRedis(PUBLISHED_KEY);
		const [published, timestamp] = state?.split(':') ?? [];
		if (published === String(revision) && started - Number(timestamp) < SITEMAP_INTERVAL_MS) {
			return;
		}

		const keys = new Set<string>();
		async function upload(name: string, xml: string) {
			await checkLease();
			const key = `${SITEMAP_S3_PATH}/${name}`;
			await uploadObject(Buffer.from(xml), key, {
				ContentType: 'application/xml',
				CacheControl: 'public, max-age=0, s-maxage=3600, must-revalidate',
			});
			keys.add(key);
		}

		await upload('sitemap_site.xml', await getSiteSitemapXml());
		let before: string | undefined;
		for (let page = 1; ; page++) {
			const profiles = await fetchUserProfiles(before);
			if (!profiles.length) break;
			const urls = profiles.map(getSchemaFromProfile);
			await upload(`sitemap_${page}.xml`, getSiteMapXmlFromSchemaUrlList(urls));
			if (profiles.length < BATCH_SIZE) break;
			before = profiles[profiles.length - 1].id;
		}

		await upload('sitemap.xml', getSitemapIndexXml(Array.from(keys, (key) => basename(key))));
		const prefix = `${SITEMAP_S3_PATH}/sitemap_`;
		for await (const key of listObjectKeys(prefix)) {
			if (
				!key.startsWith(prefix) ||
				!/^\d+\.xml$/.test(key.slice(prefix.length)) ||
				keys.has(key)
			)
				continue;
			await checkLease();
			await deleteObject(key);
		}
		await checkLease();
		await invalidateCloudFrontCache([`/${SITEMAP_S3_PATH}/*`]);
		await checkLease();
		await setKeyInRedis(PUBLISHED_KEY, `${revision}:${Date.now()}`);
		logger.info('Generated sitemap', {files: keys.size, durationMs: Date.now() - started});
	} finally {
		await lock.release();
	}
}

export function getSitemapIndexXml(files: string[]) {
	const entries = files
		.map((file) => `<sitemap><loc>${process.env.BASE_URI}/${file}</loc></sitemap>`)
		.join('\n');
	return `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</sitemapindex>`;
}

export async function getSiteSitemapXml() {
	const baseUri = process.env.BASE_URI;
	const urls: SiteMapUrl[] = [];

	for (let i = 0; i < routes.length; i += 1) {
		const priority = Math.floor((1 - ((1 / routes.length) * i) / 10) * 1000) / 1000;
		const route = routes[i];

		if ('redirect' in route) {
			continue;
		}

		if (route.admin || route.restricted || route.noIndex || route.path.includes(':')) {
			continue;
		}

		urls.push({
			location: `${baseUri}${route.path}`,
			priority,
		});
	}

	const algorithms = await fetchAlgorithms();
	for (const {path} of getAlgorithmSets(algorithms)) {
		urls.push({location: `${baseUri}${path}`, priority: 0.9});
	}
	for (const algo of algorithms) {
		urls.push({location: `${baseUri}${getAlgorithmCasePath(algo)}`, priority: 0.8});
	}

	return getSiteMapXmlFromSchemaUrlList(urls);
}

function fetchUserProfiles(before?: string) {
	return getPrisma().profile.findMany({
		where: {
			id: before ? {lt: before} : undefined,
			user: {username: {not: null}},
		},
		take: BATCH_SIZE,
		orderBy: {id: 'desc'},
		select: {
			id: true,
			bio: true,
			discord_id: true,
			twitch_link: true,
			twitter_link: true,
			youtube_link: true,
			header_image_id: true,
			pfp_image_id: true,
			user: {select: {username: true, last_solve_at: true}},
		},
	});
}

// Range 0.7 - 0.8
function getProfilePriority(profile: ProfileWithUser) {
	let isActive = false;
	if (profile.user.last_solve_at) {
		const sevenDaysInMs = 7 * 60 * 60 * 24 * 1000;
		const nowTime = Date.now();

		const delta = nowTime - new Date(profile.user.last_solve_at).getTime();
		isActive = delta < sevenDaysInMs;
	}

	const conditions = {
		hasBio: !!profile.bio,
		hasDiscord: !!profile.discord_id,
		hasTwitch: !!profile.twitch_link,
		hasTwitter: !!profile.twitter_link,
		hasYouTube: !!profile.youtube_link,
		hasHeaderImag: !!profile.header_image_id,
		hasPfp: !!profile.pfp_image_id,
		isActive,
	};

	const totalConditions = Object.keys(conditions).length;
	let conditionsMet = 0;

	for (const val of Object.values(conditions)) {
		if (val) {
			conditionsMet += 1;
		}
	}

	const conditionMetPerc = Math.floor((conditionsMet / totalConditions / 10) * 1000) / 1000;
	return 0.7 + conditionMetPerc;
}

function getSiteMapXmlFromSchemaUrlList(urls: SiteMapUrl[]): string {
	const urlListInXml = urls.map((url) => convertSchemaUrlToXml(url)).join('\n');

	return `
		<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
			${urlListInXml}
		</urlset>
	`;
}

function convertSchemaUrlToXml(url: SiteMapUrl) {
	const location = url.location ? `<loc>${url.location}</loc>` : '';
	const priority = url.priority ? `<priority>${url.priority}</priority>` : '';
	const changeFreq = url.changeFrequency ? `<changefreq>${url.changeFrequency}</changefreq>` : '';

	return `
		<url>
			${location}
			${priority}
			${changeFreq}
		</url>
	`;
}

function getSchemaFromProfile(profile: ProfileWithUser): SiteMapUrl {
	const baseUri = process.env.BASE_URI;
	const url = `${baseUri}/user/${encodeURIComponent(profile.user.username ?? '')}`;

	return {
		location: url,
		priority: getProfilePriority(profile),
		changeFrequency: 'weekly',
	};
}
