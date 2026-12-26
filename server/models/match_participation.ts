import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {Match} from '@/types/match';
import {PublicUserAccount} from '@/types/user';

export const completedMatchResult = {
	match: {
		ended_at: {not: null},
		aborted: false,
		OR: [{winner_id: {not: null}}, {winner_deleted: true}],
	},
} satisfies Prisma.MatchParticipantWhereInput;

export async function lockMatchPlayers(tx: Prisma.TransactionClient, playerIds: string[]) {
	const players = await tx.$queryRaw<{id: string}[]>`
		SELECT id FROM user_account WHERE id IN (${Prisma.join(playerIds)}) ORDER BY id FOR KEY SHARE
	`;
	return players.length === playerIds.length;
}

export function updateMatchParticipant(
	match: Match,
	user: PublicUserAccount,
	data,
	where?: Prisma.MatchParticipantWhereInput,
) {
	return getPrisma().matchParticipant.updateMany({
		where: {
			user_id: user.id,
			match_id: match.id,
			...where,
		},
		data,
	});
}

export async function getActiveMatchIdsForUser(userId: string) {
	const participants = await getPrisma().matchParticipant.findMany({
		where: {
			user_id: userId,
			match: {
				ended_at: null,
				started_at: {not: null},
			},
		},
		select: {
			match_id: true,
		},
		orderBy: {
			created_at: 'desc',
		},
		take: 5,
	});

	return participants.map((participant) => participant.match_id);
}
