import type {RecapMatchStats, RecapRival} from '@/types/stats';
import {getPrisma} from '@/server/database';
import {completedMatchResult} from '@/server/models/match_participation';
import {generateRandomString} from '@/shared/code';

export function getRecapShareByCode(code: string) {
	return getPrisma().recapShare.findUnique({
		where: {code},
		include: {
			user: {
				select: {
					username: true,
					banned_forever: true,
					profile: {select: {pfp_image: {select: {storage_path: true}}}},
				},
			},
		},
	});
}

export function getRecapShare(userId: string, year: number) {
	return getPrisma().recapShare.findUnique({
		where: {user_id_year: {user_id: userId, year}},
	});
}

export function saveRecapShare(userId: string, year: number, data: string) {
	return getPrisma().recapShare.upsert({
		where: {user_id_year: {user_id: userId, year}},
		create: {code: generateRandomString(10), user_id: userId, year, data},
		update: {data},
	});
}

export async function getRecapMatchStats(
	userId: string,
	from: number,
	to: number,
): Promise<RecapMatchStats> {
	const created_at = {gte: new Date(from), lt: new Date(to)};
	const [participations, elo] = await Promise.all([
		getPrisma().matchParticipant.findMany({
			where: {user_id: userId, created_at, ...completedMatchResult},
			orderBy: {created_at: 'asc'},
			select: {
				won: true,
				lost: true,
				match: {
					select: {
						participants: {
							where: {NOT: {user_id: userId}},
							select: {user: {select: {username: true}}},
						},
					},
				},
			},
		}),
		getPrisma().eloLog.aggregate({
			where: {player_id: userId, created_at, refunded_at: null},
			_sum: {elo_change: true},
			_count: true,
		}),
	]);

	const rivals = new Map<string, RecapRival>();
	let won = 0;
	let lost = 0;
	let streak = 0;
	let bestStreak = 0;

	for (const participation of participations) {
		if (participation.won) {
			won++;
			streak++;
			bestStreak = Math.max(bestStreak, streak);
		} else {
			streak = 0;
			if (participation.lost) {
				lost++;
			}
		}

		for (const opponent of participation.match.participants) {
			const username = opponent.user?.username;
			if (!username) {
				continue;
			}
			const rival = rivals.get(username) ?? {username, played: 0, won: 0};
			rival.played++;
			if (participation.won) {
				rival.won++;
			}
			rivals.set(username, rival);
		}
	}

	const rival = [...rivals.values()].sort((a, b) => b.played - a.played)[0];

	return {
		matches_played: participations.length,
		matches_won: won,
		matches_lost: lost,
		best_win_streak: bestStreak,
		elo_change: elo._count ? (elo._sum.elo_change ?? 0) : null,
		rival: rival && rival.played > 1 ? rival : null,
	};
}
