import type {Prisma, PrismaClient} from '@/generated/prisma/client';
import {getAlgorithmCaseState} from '@/server/util/solve/solve_method';

async function migrateLearningCases(tx: Prisma.TransactionClient, userId: string) {
	const where = {user_id: userId, learning_state: 'learning'} as const;
	const learning = await tx.algorithmProgress.findMany({where, select: {cube_key: true}});
	if (!learning.length) return;

	const favorites = await tx.algorithmFavorite.findMany({
		where: {user_id: userId},
		select: {cube_key: true},
	});
	const starred = new Set(favorites.map(({cube_key}) => cube_key));
	await tx.algorithmFavorite.createMany({
		data: learning
			.filter(({cube_key}) => !starred.has(cube_key))
			.map(({cube_key}) => ({
				user_id: userId,
				cube_key,
			})),
	});
	await tx.algorithmProgress.updateMany({where, data: {learning_state: 'not_learned'}});
}

async function readSmartCases(db: PrismaClient, userId: string, since: number, rev: number) {
	const cases = new Map<string, 'learned' | 'not_learned'>();
	const batchSize = 1000;
	let cursor: string | undefined;
	while (true) {
		const solves = await db.solve.findMany({
			where: {
				user_id: userId,
				rev: {gt: since, lte: rev},
				event_type: '333',
				is_smart_cube: true,
				dnf: false,
				trainer_name: {not: null},
				smart_turns: {not: null},
				OR: [{source_solve_id: null}, {source_solve: {dnf: false}}],
			},
			select: {id: true, trainer_name: true, smart_turns: true},
			orderBy: [{rev: 'asc'}, {id: 'asc'}],
			take: batchSize,
			...(cursor && {cursor: {id: cursor}, skip: 1}),
		});
		for (const {trainer_name: key, smart_turns: turns} of solves) {
			if (!key || !turns || cases.get(key) === 'learned') continue;
			try {
				const state = getAlgorithmCaseState(key, turns);
				if (state) cases.set(key, state);
			} catch {
				continue;
			}
		}
		if (solves.length < batchSize) return cases;
		cursor = solves[solves.length - 1].id;
	}
}

export async function syncAlgorithmProgress(db: PrismaClient, userId: string, rev: number) {
	const where = {user_id: userId};
	const select = {algorithm_progress_rev: true};
	const feature = await db.userFeatureState.findUnique({where, select});
	let since = feature?.algorithm_progress_rev ?? -1;
	while (since < rev) {
		const cases = await readSmartCases(db, userId, since, rev);
		since = await db.$transaction(async (tx) => {
			if (!feature)
				await tx.userFeatureState.createMany({data: [where], skipDuplicates: true});
			const {count} = await tx.userFeatureState.updateMany({
				where: {...where, algorithm_progress_rev: since},
				data: {algorithm_progress_rev: rev},
			});
			if (!count) {
				const current = await tx.userFeatureState.findUniqueOrThrow({where, select});
				return current.algorithm_progress_rev;
			}
			if (since === -1) await migrateLearningCases(tx, userId);
			if (!cases.size) return rev;
			await tx.algorithmProgress.createMany({
				data: Array.from(cases, ([cube_key, learning_state]) => ({
					...where,
					cube_key,
					learning_state,
					is_manual: false,
				})),
				skipDuplicates: true,
			});
			const learned = Array.from(cases.keys()).filter((key) => cases.get(key) === 'learned');
			if (learned.length) {
				await tx.algorithmProgress.updateMany({
					where: {
						...where,
						cube_key: {in: learned},
						learning_state: 'not_learned',
						is_manual: false,
					},
					data: {learning_state: 'learned'},
				});
			}
			return rev;
		});
	}

	const [favorites, progress] = await Promise.all([
		db.algorithmFavorite.findMany({where}),
		db.algorithmProgress.findMany({where, select: {cube_key: true, learning_state: true}}),
	]);
	return {favorites, progress};
}
