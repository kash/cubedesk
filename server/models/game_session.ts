import type {GameType} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {BLITZ_DURATION_MS, blitzScore, BlitzSolve, blitzTimeMs} from '@/shared/blitz';
import {gameSessionInclude} from '@/types/game';

export function getGameSessionById(id: string) {
	return getPrisma().gameSession.findUnique({
		where: {
			id,
		},
		include: gameSessionInclude,
	});
}

export function getGameSessionsByUserId(userId: string) {
	return getPrisma().gameSession.findMany({
		where: {
			user_id: userId,
		},
		orderBy: {
			created_at: 'desc',
		},
		include: gameSessionInclude,
	});
}

export function createGameSession(userId: string, gameType: GameType, matchId?: string | null) {
	return getPrisma().gameSession.create({
		data: {
			user_id: userId,
			match_id: matchId ?? null,
			game_type: gameType,
		},
	});
}

export function deleteGameSession(id: string) {
	return getPrisma().gameSession.delete({
		where: {
			id,
		},
	});
}

export async function getBlitzBest(userId: string, excludeId?: string) {
	const best = await getPrisma().gameSession.aggregate({
		where: {user_id: userId, game_type: 'BLITZ', id: {not: excludeId}},
		_max: {solve_count: true},
	});
	return best._max.solve_count ?? 0;
}

export async function finishBlitz(userId: string, id: string, solves: BlitzSolve[]) {
	const session = await getPrisma().gameSession.upsert({
		where: {id, user_id: userId, game_type: 'BLITZ'},
		update: {},
		create: {
			id,
			user_id: userId,
			game_type: 'BLITZ',
			solve_count: blitzScore(solves),
			total_time: BLITZ_DURATION_MS / 1000,
			solves: {
				createMany: {
					data: solves.map((solve) => ({
						user_id: userId,
						event_type: '333',
						from_timer: false,
						scramble: solve.scramble,
						started_at: solve.startedAt,
						ended_at: solve.startedAt + solve.ms,
						raw_time: solve.ms / 1000,
						time: solve.penalty === 'DNF' ? -1 : blitzTimeMs(solve) / 1000,
						dnf: solve.penalty === 'DNF',
						plus_two: solve.penalty === '+2',
					})),
				},
			},
		},
		select: {solve_count: true},
	});
	const previousBest = await getBlitzBest(userId, id);
	return {previousBest, best: Math.max(previousBest, session.solve_count)};
}
