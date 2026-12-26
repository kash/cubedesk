import 'dotenv/config';
import {getPrisma} from '@/server/database';
import {invalidateCloudFrontCache} from '@/server/services/cloudfront';
import {setKeyInRedis} from '@/server/services/redis';
import {initSiteMapGeneration} from '@/server/services/sitemap';
import {deleteObject, uploadObject} from '@/server/services/storage';
import process from 'process';

jest.mock('@/components/layout/Routes', () => ({routes: []}));
jest.mock('@/server/services/cloudfront', () => ({invalidateCloudFrontCache: jest.fn()}));
jest.mock('@/server/services/redis', () => ({
	...jest.requireActual('@/server/services/redis'),
	acquireRedisLock: async () => ({expiration: Infinity, release: jest.fn()}),
	getValueFromRedis: async () => 'stale:0',
	setKeyInRedis: jest.fn(),
}));
jest.mock('@/server/services/storage', () => ({
	uploadObject: jest.fn(),
	deleteObject: jest.fn(),
	async *listObjectKeys() {
		yield 'site/sitemaps/sitemap_999999.xml';
		yield 'site/sitemaps/sitemap_site.xml';
		yield 'site/sitemaps/sitemap_other.xml';
		yield 'other/sitemap_999999.xml';
	},
}));

const databaseTest = process.env.DELETION_DB_TESTS === '1' ? it : it.skip;

databaseTest(
	'sitemap publication retries a failed invalidation and only prunes stale profile pages',
	async () => {
		const url = new URL(process.env.DATABASE_URL ?? '');
		if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
			throw new Error('Local PostgreSQL required');
		const previous = process.env.ENV;
		try {
			process.env.ENV = 'production';
			jest.mocked(invalidateCloudFrontCache).mockRejectedValueOnce(new Error('unavailable'));
			await expect(initSiteMapGeneration()).rejects.toThrow('unavailable');
			expect(setKeyInRedis).not.toHaveBeenCalled();
			await initSiteMapGeneration();
			expect(setKeyInRedis).toHaveBeenCalledTimes(1);
			expect(invalidateCloudFrontCache).toHaveBeenLastCalledWith(['/site/sitemaps/*']);
			expect(jest.mocked(deleteObject).mock.calls).toEqual([
				['site/sitemaps/sitemap_999999.xml'],
				['site/sitemaps/sitemap_999999.xml'],
			]);
			const index = jest
				.mocked(uploadObject)
				.mock.calls.find(([, key]) => key === 'site/sitemaps/sitemap.xml');
			expect(index?.[0].toString()).toContain('sitemap_site.xml');
			expect(index?.[0].toString()).not.toContain('sitemap_999999.xml');
		} finally {
			if (previous === undefined) delete process.env.ENV;
			else process.env.ENV = previous;
			await getPrisma().$disconnect();
		}
	},
);
