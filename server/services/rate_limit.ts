import {logger} from '@/server/services/logger';
import {createRedisKey, getRedisPubClient, RedisNamespace} from '@/server/services/redis';
import {ipBucket} from '@/server/util/client_ip';
import {LRUCache} from 'lru-cache';
import {createHash} from 'node:crypto';

const increment = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return count`;

const local = new LRUCache<string, {count: number}>({max: 50_000});
let lastWarning = 0;

async function consume(scope: string, identity: string, max: number, seconds: number) {
	const hash = createHash('sha256').update(identity).digest('base64url');
	const {key} = createRedisKey(RedisNamespace.RATE_LIMIT, `${scope}:${hash}`);
	const redis = getRedisPubClient();
	let timer: NodeJS.Timeout | undefined;
	try {
		if (redis?.status === 'ready') {
			const count = await Promise.race([
				redis.eval(increment, 1, key, seconds),
				new Promise<never>((_, reject) => {
					timer = setTimeout(() => reject(new Error('Rate limit timed out')), 500);
				}),
			]);
			return Number(count) <= max;
		}
	} catch (error) {
		if (Date.now() - lastWarning > 60_000) {
			lastWarning = Date.now();
			logger.warn('Using local rate limits', {error});
		}
	} finally {
		clearTimeout(timer);
	}

	const counter = local.get(key);
	if (counter) return ++counter.count <= max;
	local.set(key, {count: 1}, {ttl: seconds * 1000});
	return true;
}

const limits = {
	moderation: {ip: 120, seconds: 60},
	api: {ip: 1800, account: 600, seconds: 60},
	login: {ip: 10, email: 10, seconds: 60},
	signup: {ip: 5, seconds: 900},
	password: {ip: 20, account: 5, seconds: 300},
	resetEmail: {ip: 10, email: 3, seconds: 900},
	resetCode: {ip: 20, email: 5, seconds: 900},
	friends: {ip: 60, account: 15, seconds: 600},
	challengeCreate: {ip: 30, account: 10, seconds: 600},
	challengeRound: {ip: 120, account: 60, seconds: 60},
	matchLookup: {ip: 60, account: 20, seconds: 60},
	chat: {ip: 60, account: 6, seconds: 10},
	reports: {ip: 30, account: 5, seconds: 3600},
	uploads: {ip: 40, account: 10, seconds: 600},
	imports: {ip: 20, account: 5, seconds: 600},
	demo: {ip: 60, seconds: 60},
	wca: {ip: 60, account: 30, seconds: 60},
};

export type RateLimit = keyof typeof limits;

export async function allowRequest(
	scope: RateLimit,
	ip: string | null,
	userId?: string,
	getInput?: () => Promise<unknown>,
) {
	const rule = limits[scope];
	if (!(await consume(`${scope}:ip`, ipBucket(ip), rule.ip, rule.seconds))) return false;
	if ('account' in rule && userId) {
		return consume(`${scope}:user`, userId, rule.account, rule.seconds);
	}
	if (!('email' in rule)) return true;
	const input = await getInput?.();
	if (input && typeof input === 'object' && 'email' in input && typeof input.email === 'string') {
		return consume(
			`${scope}:email`,
			input.email.trim().toLowerCase(),
			rule.email,
			rule.seconds,
		);
	}
	return true;
}

export function allowView(
	type: 'profile' | 'solve',
	id: string,
	ip: string | null,
	userId?: string,
) {
	const viewer = userId ? `user:${userId}` : `ip:${ipBucket(ip)}`;
	return consume(`view:${type}`, `${id}:${viewer}`, 1, 86400);
}

export function allowFriendRequest(sender: string, recipient: string) {
	return consume('friend-pair', [sender, recipient].sort().join(':'), 1, 60);
}
