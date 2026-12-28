import {Prisma} from '@/generated/prisma/client';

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
