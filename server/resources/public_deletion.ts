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

async function reconcileTrainerLikes(tx: Prisma.TransactionClient, userId: string) {
	const trainers = await tx.$queryRaw<{id: string}[]>`
		SELECT id FROM bridge_custom_trainer
		WHERE user_id <> ${userId} AND id IN (
			SELECT custom_trainer_id FROM bridge_custom_trainer_like
			WHERE user_id = ${userId} OR creator_id = ${userId}
		)
		ORDER BY id FOR NO KEY UPDATE`;
	if (!trainers.length) return;
	await tx.$executeRaw`
		UPDATE bridge_custom_trainer t SET like_count = (
			SELECT count(*)::int FROM bridge_custom_trainer_like
			WHERE custom_trainer_id = t.id AND user_id <> ${userId} AND creator_id <> ${userId}
		) WHERE t.id = ANY(${trainers.map(({id}) => id)})`;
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
	await reconcileTrainerLikes(tx, userId);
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
