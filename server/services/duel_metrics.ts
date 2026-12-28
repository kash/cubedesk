import {buildDuelMetrics, DuelMetrics} from '@/server/models/duel_metrics';
import {logger} from '@/server/services/logger';
import {
	acquireRedisLock,
	createRedisKey,
	getRedisPubClient,
	RedisNamespace,
} from '@/server/services/redis';

const key = createRedisKey(RedisNamespace.ADMIN_METRICS, 'duels-v2').key;
const refreshMs = 15 * 60_000;
let building = false;

async function refresh() {
	if (building) return;
	building = true;
	try {
		const lock = await acquireRedisLock(
			createRedisKey(RedisNamespace.ADMIN_METRICS, 'duels-refresh'),
			300_000,
		);
		if (!lock) return;
		try {
			const snapshot = await buildDuelMetrics();
			if (Date.now() >= lock.expiration) return;
			await getRedisPubClient().set(key, JSON.stringify(snapshot), 'EX', 86400);
		} catch (error) {
			logger.error('Could not build 1v1 analytics', {error});
			await getRedisPubClient().set(key + ':error', '1', 'EX', 60);
		} finally {
			await lock.release();
		}
	} catch (error) {
		logger.warn('Could not refresh 1v1 analytics', {error});
	} finally {
		building = false;
	}
}

export async function getDuelMetrics() {
	const redis = getRedisPubClient();
	if (redis.status !== 'ready') return {status: 'unavailable' as const};
	const value = await redis.get(key);
	const snapshot: DuelMetrics | null = value ? JSON.parse(value) : null;
	const stale = !snapshot || Date.now() - Date.parse(snapshot.cutoff) >= refreshMs;
	if (stale) {
		if (await redis.exists(key + ':error')) {
			if (!snapshot) return {status: 'unavailable' as const};
		} else void refresh();
	}
	if (!snapshot) return {status: 'preparing' as const};
	return {status: 'ready' as const, stale, snapshot};
}
