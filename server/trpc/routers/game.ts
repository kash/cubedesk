import {GameType} from '@/generated/prisma/client';
import {getParticipantMatchRef} from '@/server/match/authorization';
import {
	createGameSession,
	deleteGameSession,
	getGameSessionById,
	getGameSessionsByUserId,
} from '@/server/models/game_session';
import {protectedProcedure, router} from '@/server/trpc/trpc';
import {serializeSolveTimestamps} from '@/server/util/serialize';
import {isMatchType} from '@/shared/match/consts';
import {GameSessionWithRelations} from '@/types/game';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

function serializeGameSession(session: GameSessionWithRelations) {
	return {
		...session,
		solves: session.solves.map(serializeSolveTimestamps),
	};
}

export const gameRouter = router({
	session: protectedProcedure
		.input(
			z.object({
				id: z.string(),
			}),
		)
		.query(async ({ctx, input}) => {
			const session = await getGameSessionById(input.id);
			if (!session || session.user_id !== ctx.user.id) {
				throw new TRPCError({code: 'NOT_FOUND'});
			}

			return serializeGameSession(session);
		}),

	sessions: protectedProcedure.query(async ({ctx}) => {
		const sessions = await getGameSessionsByUserId(ctx.user.id);
		return sessions.map(serializeGameSession);
	}),

	createSession: protectedProcedure
		.input(
			z.object({
				gameType: z.enum(GameType),
				matchId: z.string().nullish(),
			}),
		)
		.mutation(async ({ctx, input}) => {
			if (input.matchId != null) {
				if (!isMatchType(input.gameType)) {
					throw new TRPCError({code: 'BAD_REQUEST', message: 'This game is solo only'});
				}
				if (!(await getParticipantMatchRef(ctx.user, input.matchId))) {
					throw new TRPCError({code: 'NOT_FOUND'});
				}
			}
			return createGameSession(ctx.user.id, input.gameType, input.matchId);
		}),

	deleteSession: protectedProcedure
		.input(
			z.object({
				id: z.string(),
			}),
		)
		.mutation(async ({ctx, input}) => {
			const session = await getGameSessionById(input.id);
			if (!session || session.user_id !== ctx.user.id) {
				throw new TRPCError({code: 'NOT_FOUND'});
			}

			if (session.match_id) {
				throw new TRPCError({
					code: 'BAD_REQUEST',
					message: 'Match results cannot be deleted',
				});
			}
			return deleteGameSession(input.id);
		}),
});
