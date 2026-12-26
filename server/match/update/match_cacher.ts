import {MatchCache, MatchPlayerCache} from '@/client/shared/match/types';
import {getMatchById} from '@/server/models/match';
import {logger} from '@/server/services/logger';
import {
	createRedisKey,
	deleteKeyInRedis,
	generatedRedisKey,
	getRedisPubClient,
	getValueFromRedis,
	RedisNamespace,
} from '@/server/services/redis';
import {FullMatch, FullMatchParticipant, Match} from '@/types/match';

export class MatchCacher {
	matchId: string;
	redisKey: generatedRedisKey;

	constructor(matchId: string) {
		this.matchId = matchId;
		this.redisKey = createRedisKey(RedisNamespace.MATCH_CACHE, matchId);
	}

	async getCached(): Promise<MatchCache | null> {
		const cachedResult = await getValueFromRedis(this.redisKey);
		return cachedResult ? JSON.parse(cachedResult) : null;
	}

	async clear() {
		await deleteKeyInRedis(this.redisKey);
	}

	async fetchFromCache(): Promise<MatchCache> {
		const cached = await this.getCached();
		if (cached) {
			return cached;
		}

		const reserved = await getRedisPubClient().set(this.redisKey.key, 'null', 'EX', 30, 'NX');
		try {
			const result = await this.constructMatchCacheFromScratch();
			if (result.basicMatch.ended_at) {
				await this.clear();
			} else if (reserved) {
				await this.updateCache(result, true);
			}
			return result;
		} catch (error) {
			if (reserved) {
				await this.clear();
			}
			throw error;
		}
	}

	async updatePlayerLastSolveAt(userId: string, lastSolveAt: Date) {
		const cachedResult = await this.fetchFromCache();
		const playerIndex = cachedResult.players.findIndex((player) => player.userId === userId);

		if (playerIndex < 0) {
			logger.warn('Player not found in match cache', {
				userId,
			});
			return;
		}

		const currentSolveCount = cachedResult.players[playerIndex].solveCount;
		cachedResult.players[playerIndex].solveCount = currentSolveCount + 1;
		cachedResult.players[playerIndex].solveStartedAt = null;
		cachedResult.players[playerIndex].lastSolveAt = lastSolveAt;
		cachedResult.players[playerIndex].solving = false;

		return this.updateCache(cachedResult);
	}

	async setPlayerSolving(userId: string, solving: boolean) {
		const cachedResult = await this.fetchFromCache();
		const playerIndex = cachedResult.players.findIndex((player) => player.userId === userId);

		if (playerIndex < 0) {
			logger.warn('Player not found in match cache', {
				userId,
			});
			return;
		}

		const solveStartedAt = solving ? new Date() : null;
		cachedResult.players[playerIndex].solveStartedAt = solveStartedAt;
		cachedResult.players[playerIndex].forfeitWarningSent = false;
		cachedResult.players[playerIndex].solving = solving;

		return this.updateCache(cachedResult);
	}

	async setForfeitWarningSent(userId: string, warningSent: boolean) {
		return this.updatePlayerCacheValue(userId, 'forfeitWarningSent', warningSent);
	}

	private async updatePlayerCacheValue<T extends keyof MatchPlayerCache>(
		userId: string,
		key: T,
		value: MatchPlayerCache[T],
	) {
		const cachedResult = await this.fetchFromCache();
		const playerIndex = cachedResult.players.findIndex((player) => player.userId === userId);

		if (playerIndex < 0) {
			logger.warn('Player not found in match cache', {
				userId,
			});
			return;
		}

		cachedResult.players[playerIndex][key] = value;
		return this.updateCache(cachedResult);
	}

	private async constructMatchCacheFromScratch(): Promise<MatchCache> {
		const match = await getMatchById(this.matchId);
		if (!match) {
			throw new Error(`Cannot build match cache: match ${this.matchId} not found`);
		}

		const playerCaches: MatchPlayerCache[] = [];
		for (const player of match.participants) {
			const matchPlayerCache = this.constructMatchPlayerCache(player);
			playerCaches.push(matchPlayerCache);
		}

		return {
			matchId: match.id,
			basicMatch: this.getBasicMatchDetails(match),
			players: playerCaches,
		};
	}

	private getBasicMatchDetails(match: FullMatch): Match {
		const newMatch = {...match};

		for (const key of Object.keys(newMatch)) {
			const value = newMatch[key];
			if (typeof value === 'object' && !(value instanceof Date)) {
				delete newMatch[key];
			}
		}

		return newMatch;
	}

	constructMatchPlayerCache(player: FullMatchParticipant): MatchPlayerCache {
		const solves = player.solves;

		const playerCreatedAt = player.created_at;
		let lastSolveAt;

		if (!solves || !solves.length) {
			lastSolveAt = playerCreatedAt;
		} else {
			lastSolveAt = solves[solves.length - 1].created_at;
		}

		return {
			userId: player.user_id,
			lastSolveAt,
			user: player.user,
			solveStartedAt: null,
			solving: false,
			forfeitWarningSent: false,
			solveCount: solves ? solves.length : 0,
		};
	}

	private async updateCache(resultToCache: MatchCache, initial = false): Promise<MatchCache> {
		const redis = getRedisPubClient();
		const value = JSON.stringify(resultToCache);
		if (initial) {
			await redis.set(this.redisKey.key, value, 'EX', 3600, 'XX');
		} else {
			await redis.set(this.redisKey.key, value, 'KEEPTTL', 'XX');
		}
		return resultToCache;
	}
}
