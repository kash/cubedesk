import type {Prisma} from '@/generated/prisma/client';
import {createRedisKey, getRedisPubClient, RedisNamespace} from '@/server/services/redis';
import {randomUUID} from 'node:crypto';

const leaderboardGeneration = createRedisKey(RedisNamespace.LEADERBOARDS, 'generation').key;

export async function getLeaderboardGeneration() {
	const redis = getRedisPubClient();
	if (redis?.status !== 'ready') return null;
	try {
		const current = await redis.get(leaderboardGeneration);
		if (current) return current;
		const generation = randomUUID();
		if (await redis.set(leaderboardGeneration, generation, 'NX')) return generation;
		return await redis.get(leaderboardGeneration);
	} catch {
		return null;
	}
}

export async function publishPublicDeletion() {
	await getRedisPubClient().set(leaderboardGeneration, randomUUID());
}

async function reconcileAlgorithmLikes(tx: Prisma.TransactionClient, userId: string) {
	const algorithms = await tx.$queryRaw<{id: string}[]>`
		SELECT id FROM custom_algorithm
		WHERE user_id <> ${userId} AND id IN (
			SELECT custom_algorithm_id FROM custom_algorithm_like
			WHERE user_id = ${userId} OR creator_id = ${userId}
		)
		ORDER BY id FOR NO KEY UPDATE`;
	if (!algorithms.length) return;
	await tx.$executeRaw`
		UPDATE custom_algorithm t SET like_count = (
			SELECT count(*)::int FROM custom_algorithm_like
			WHERE custom_algorithm_id = t.id AND user_id <> ${userId} AND creator_id <> ${userId}
		) WHERE t.id = ANY(${algorithms.map(({id}) => id)})`;
}

type RemovedSolves = {registered: bigint; imported: bigint};

export async function preparePublicDeletion(tx: Prisma.TransactionClient, userId: string) {
	const {cutoff} = (await tx.adminSolveTotals.findUnique({where: {id: 1}})) ?? {cutoff: null};
	const [removed] = cutoff
		? await tx.$queryRaw<RemovedSolves[]>`
			SELECT count(*) FILTER (WHERE NOT bulk) AS registered,
				count(*) FILTER (WHERE bulk) AS imported
			FROM solve WHERE user_id = ${userId} AND source_solve_id IS NULL AND created_at < ${cutoff}`
		: [{registered: BigInt(0), imported: BigInt(0)}];
	await reconcileAlgorithmLikes(tx, userId);
	return {cutoff, ...removed};
}

export async function finishPublicDeletion(
	tx: Prisma.TransactionClient,
	{cutoff, registered, imported}: RemovedSolves & {cutoff: Date | null},
) {
	const adjusted = await tx.adminSolveTotals.updateMany({
		where: {id: 1, cutoff, registered: {gte: registered}, imported: {gte: imported}},
		data: {
			registered: {decrement: registered},
			imported: {decrement: imported},
			revision: {increment: 1},
		},
	});
	if (adjusted.count) return;
	await tx.adminSolveTotals.upsert({
		where: {id: 1},
		create: {id: 1, revision: 1},
		update: {cutoff: null, revision: {increment: 1}},
	});
}
