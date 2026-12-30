import {MatchConst} from '@/client/shared/match/consts';
import {getPrisma} from '@/server/database';
import {canJoinAsGuest, guestCookie, guestPlayerId} from '@/server/match/guest';
import {writeGuestSolve} from '@/server/match/update/solve';
import {createGameOptions} from '@/server/models/game_options';
import {
	createMatch,
	getMatchByLinkCode,
	getMatchBySpectateCode,
	getVisibleMatch,
} from '@/server/models/match';
import {getRankedOverview} from '@/server/models/match_participation';
import {createMatchSession} from '@/server/models/match_session';
import {protectedProcedure, publicProcedure, router} from '@/server/trpc/trpc';
import {MATCH_TYPES} from '@/shared/match/consts';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {TRPCError} from '@trpc/server';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';

export const matchRouter = router({
	recordPlayVisit: protectedProcedure.mutation(async ({ctx}) => {
		const day = new Date();
		day.setUTCHours(0, 0, 0, 0);
		await getPrisma().playVisit.createMany({
			data: [{user_id: ctx.user.id, day}],
			skipDuplicates: true,
		});
	}),

	rankedOverview: protectedProcedure.query(({ctx}) => getRankedOverview(ctx.user.id)),

	guestInvite: publicProcedure
		.input(z.object({code: z.string().min(1).max(100)}))
		.mutation(async ({ctx, input}) => {
			if (ctx.user) throw new TRPCError({code: 'FORBIDDEN'});
			const match = await getMatchByLinkCode(input.code, true);
			if (!match) return null;
			const cookie = z.uuid().safeParse(ctx.req.cookies[guestCookie]);
			const token = cookie.success ? cookie.data : randomUUID();
			const playerId = guestPlayerId(token, match.match_session_id);
			if (!playerId || !canJoinAsGuest(match, playerId)) return null;

			ctx.res.cookie(guestCookie, token, {
				httpOnly: true,
				secure: ctx.req.secure || process.env.NODE_ENV === 'production',
				sameSite: 'lax',
				path: '/',
				maxAge: 86400 * 1000,
			});
			return {playerId, match: getVisibleMatch(match, playerId)};
		}),

	guestSolve: publicProcedure
		.input(
			z.object({
				matchId: z.string().min(1).max(100),
				sessionId: z.string().min(1).max(100),
				change: z.discriminatedUnion('kind', [
					z.object({
						kind: z.literal('create'),
						round: z.int().nonnegative(),
						solve: z.object({
							time: z.number(),
							raw_time: z.number(),
							scramble: z.string().max(10000),
							dnf: z.boolean(),
							plus_two: z.boolean(),
						}),
					}),
					z.object({
						kind: z.literal('penalty'),
						solveId: z.uuid(),
						penalty: z.enum(['dnf', 'plus_two']),
					}),
				]),
			}),
		)
		.mutation(({ctx, input}) => {
			const id = guestPlayerId(ctx.req.cookies[guestCookie], input.sessionId);
			if (ctx.user || !id) throw new TRPCError({code: 'FORBIDDEN'});
			return writeGuestSolve(input.matchId, id, input.change);
		}),

	byLinkCode: protectedProcedure
		.input(
			z.object({
				code: z.string(),
			}),
		)
		.query(async ({ctx, input}) => {
			const match = await getMatchByLinkCode(input.code, true);
			return match && getVisibleMatch(match, ctx.user.id);
		}),

	bySpectateCode: protectedProcedure
		.input(
			z.object({
				code: z.string(),
			}),
		)
		.query(({input}) => getMatchBySpectateCode(input.code, true)),

	createWithNewSession: protectedProcedure
		.input(
			z.object({
				min_players: z.number().int().min(2).max(6),
				max_players: z.number().int().min(2).max(6),
				match_type: z.enum(MATCH_TYPES),
				event_type: z.string(),
				head_to_head_target_win_count: z.number().int().optional(),
			}),
		)
		.mutation(async ({ctx, input}) => {
			const {user} = ctx;

			if (input.min_players > input.max_players) {
				throw new TRPCError({
					code: 'BAD_REQUEST',
					message: 'Minimum players cannot be more than maximum players',
				});
			}

			const eventType = getEventTypeInfoById(input.event_type);
			if (!eventType) {
				throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid event type'});
			}

			const h2hTargetWin = input.head_to_head_target_win_count;
			if (h2hTargetWin !== undefined && (h2hTargetWin < 3 || h2hTargetWin > 100)) {
				throw new TRPCError({
					code: 'BAD_REQUEST',
					message: 'Head to head target win count must be between 3 and 100',
				});
			}

			const sesh = await createMatchSession(input, user, true);

			await createGameOptions({
				match_session_id: sesh.id,
				game_type: input.match_type,
				event_type: input.event_type || '333',
				head_to_head_target_win_count:
					h2hTargetWin ?? MatchConst.HEAD_TO_HEAD_FIRST_TO_COUNT,
			});

			return createMatch(sesh, false);
		}),
});
