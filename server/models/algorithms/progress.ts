import type {Prisma, PrismaClient} from '@/generated/prisma/client';
import {LAST_LAYER_CASE_KEYS} from '@/server/util/solve/ll_states';
import {getAlgorithmCaseStates} from '@/server/util/solve/solve_method';

const ALGORITHM_ANALYSIS_VERSION = 1;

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
				trainer_name: {in: LAST_LAYER_CASE_KEYS},
				smart_turns: {not: null},
				OR: [{source_solve_id: null}, {source_solve: {user_id: userId, dnf: false}}],
			},
			select: {
				id: true,
				trainer_name: true,
				smart_turns: true,
				source_solve: {select: {smart_turns: true}},
			},
			orderBy: [{rev: 'asc'}, {id: 'asc'}],
			take: batchSize,
			...(cursor && {cursor: {id: cursor}, skip: 1}),
		});
		for (const solve of solves) {
			const key = solve.trainer_name;
			const turns = solve.source_solve?.smart_turns ?? solve.smart_turns;
			if (!key || !turns) continue;
			try {
				for (const result of getAlgorithmCaseStates(key, turns)) {
					if (result.learned === null || cases.get(result.key) === 'learned') continue;
					cases.set(result.key, result.learned ? 'learned' : 'not_learned');
				}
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
	const select = {algorithm_progress_rev: true, algorithm_analysis_version: true};
	const next = {
		algorithm_progress_rev: rev,
		algorithm_analysis_version: ALGORITHM_ANALYSIS_VERSION,
	};
	let feature = await db.userFeatureState.findUnique({where, select});
	while (true) {
		const previous = feature ?? {algorithm_progress_rev: -1, algorithm_analysis_version: 0};
		const {algorithm_progress_rev: lastRev, algorithm_analysis_version: version} = previous;
		if (lastRev > rev || version > ALGORITHM_ANALYSIS_VERSION) break;
		const recheck = version < ALGORITHM_ANALYSIS_VERSION;
		const since = recheck ? -1 : lastRev;
		if (since >= rev) break;

		const cases = await readSmartCases(db, userId, since, rev);
		feature = await db.$transaction(async (tx) => {
			if (!feature)
				await tx.userFeatureState.createMany({data: [where], skipDuplicates: true});
			const {count} = await tx.userFeatureState.updateMany({
				where: {...where, ...previous},
				data: next,
			});
			if (!count) return tx.userFeatureState.findUniqueOrThrow({where, select});
			if (lastRev === -1) await migrateLearningCases(tx, userId);
			if (!cases.size) return next;
			await tx.algorithmProgress.deleteMany({
				where: {
					...where,
					cube_key: {in: Array.from(cases.keys())},
					learning_state: 'no_data',
				},
			});
			await tx.algorithmProgress.createMany({
				data: Array.from(cases, ([cube_key, learning_state]) => ({
					...where,
					cube_key,
					learning_state,
					is_manual: false,
				})),
				skipDuplicates: true,
			});
			const correct = (from: 'learned' | 'not_learned', to: 'learned' | 'not_learned') =>
				tx.algorithmProgress.updateMany({
					where: {
						...where,
						cube_key: {
							in: Array.from(cases.keys()).filter((key) => cases.get(key) === to),
						},
						learning_state: from,
						is_manual: false,
					},
					data: {learning_state: to},
				});
			await correct('not_learned', 'learned');
			if (recheck) await correct('learned', 'not_learned');
			return next;
		});
	}

	const [favorites, progress] = await Promise.all([
		db.algorithmFavorite.findMany({where}),
		db.algorithmProgress.findMany({where, select: {cube_key: true, learning_state: true}}),
	]);
	return {favorites, progress};
}
