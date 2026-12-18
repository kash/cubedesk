import type {RecapMatchStats} from '@/types/stats';
import {getPrisma} from '@/server/database';
import {generateRandomString} from '@/shared/code';

export function getRecapShareByCode(code: string) {
	return getPrisma().recapShare.findUnique({
		where: {code},
		include: {user: {select: {username: true, banned_forever: true}}},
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

export function deleteRecapShare(userId: string, year: number) {
	return getPrisma().recapShare.deleteMany({where: {user_id: userId, year}});
}

export async function getRecapMatchStats(
	userId: string,
	from: number,
	to: number,
): Promise<RecapMatchStats> {
	const where = {
		user_id: userId,
		created_at: {gte: new Date(from), lt: new Date(to)},
		match: {NOT: [{winner_id: null}]},
	};

	const [played, won, lost] = await Promise.all([
		getPrisma().matchParticipant.count({where}),
		getPrisma().matchParticipant.count({where: {...where, won: true}}),
		getPrisma().matchParticipant.count({where: {...where, lost: true}}),
	]);

	return {matches_played: played, matches_won: won, matches_lost: lost};
}
