import {logger} from '@/server/services/logger';
import {Serialized} from '@/types/serialized';
import Redis from 'ioredis';
import Redlock, {Lock} from 'redlock';

let redlock: Redlock;
let redisPubClient: Redis;
let redisSubClient: Redis;

export enum RedisNamespace {
	RETENTION = 'cd:retention',
	RATE_LIMIT = 'cd:limit',
	WCA_PROFILE = 'cd:wca:profile',
	ADMIN_METRICS = 'cd:admin:metrics',
	PRO_DATA = 'cd:pro',
	PLAY = 'cd:play',
	SITEMAP = 'cd:site:sitemap_lock',
	MATCH_CACHE = 'cd:match:cache',
	MATCH_ACTIVITY = 'cd:match:activity',
	TRAINER_DATA = 'cd:trainerdata',
	TRAINER_DATA_DATE = 'cd:trainerdata:date',
	LEADERBOARDS = 'cd:leaderboards',
	DISCORD_MEMBER_JOINED = 'cd:discord:member_joined',
	RECAP_COMMUNITY = 'cd:recap:community',
}

export type generatedRedisKey = {
	key: string;
};

export function createRedisKey(redisKey: RedisNamespace, hash: string = ''): generatedRedisKey {
	return {
		key: `${redisKey}#${hash}`,
	};
}

export async function initRedisClient() {
	if (!process.env.REDIS_URL) {
		throw new Error('REDIS_URL is not set');
	}

	redisPubClient = new Redis(process.env.REDIS_URL);
	redisSubClient = redisPubClient.duplicate();

	const clientConnectionPromise = [
		new Promise((resolve, reject) => {
			// A connected socket can still be authenticating or checking server readiness.
			redisPubClient.once('ready', resolve);
			redisPubClient.on('error', (err) => reject(err));
		}),
		new Promise((resolve, reject) => {
			redisSubClient.once('ready', resolve);
			redisSubClient.on('error', (err) => reject(err));
		}),
	];

	logger.debug('Attempting to connect Redis client');
	await Promise.all(clientConnectionPromise);
	connectRedisLock();
	logger.debug('Redis client connected successfully.');
}

function connectRedisLock() {
	// redlock v5 omits ioredis from its dependencies, so its Client type is a separate
	// ioredis type identity from ours; the runtime object is a compatible ioredis v5 client
	redlock = new Redlock([redisPubClient] as unknown as ConstructorParameters<typeof Redlock>[0], {
		driftFactor: 0.01,
		retryCount: 0,
		retryJitter: 200,
		automaticExtensionThreshold: 500,
	});
}

export async function acquireRedisLock(
	redisKey: generatedRedisKey,
	durationMs: number,
): Promise<Lock | null> {
	try {
		return await redlock.acquire([redisKey.key], durationMs);
	} catch (e) {
		return null;
	}
}

export function getRedisPubClient() {
	return redisPubClient;
}

export function getRedisSubClient() {
	return redisSubClient;
}

export async function keyExistsInRedis({key}: generatedRedisKey): Promise<number> {
	const client = getRedisPubClient();
	return client.exists(key);
}

export async function getValueFromRedis({key}: generatedRedisKey): Promise<string | null> {
	const client = getRedisPubClient();
	return client.get(key);
}

export async function setKeyInRedis(
	{key}: generatedRedisKey,
	value: string,
	expireSeconds?: number,
): Promise<string> {
	const client = getRedisPubClient();
	if (expireSeconds) {
		return client.set(key, value, 'EX', expireSeconds);
	}
	return client.set(key, value);
}

export async function getOrSetCachedJson<T>(
	redisKey: generatedRedisKey,
	expireSeconds: number,
	load: () => Promise<T>,
): Promise<Serialized<T>> {
	const cached = await getValueFromRedis(redisKey).catch((error) => {
		logger.warn('Could not read cached value from Redis', {key: redisKey.key, error});
		return null;
	});
	if (cached) {
		return JSON.parse(cached);
	}

	const json = JSON.stringify(await load());
	setKeyInRedis(redisKey, json, expireSeconds).catch((error) => {
		logger.warn('Could not cache value in Redis', {key: redisKey.key, error});
	});
	return JSON.parse(json);
}

export async function deleteKeyInRedis({key}: generatedRedisKey): Promise<number> {
	const client = getRedisPubClient();
	return client.del(key);
}
