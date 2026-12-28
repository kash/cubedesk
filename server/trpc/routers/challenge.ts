import type {TRPCContext} from '@/server/trpc/context';
import {
	ChallengePlayer,
	createChallenge,
	getChallenge,
	joinChallenge,
	recentChallenges,
	startChallengeRound,
	submitChallengeRound,
} from '@/server/models/friend_challenge';
import {publicProcedure, router} from '@/server/trpc/trpc';
import {CHALLENGE_TARGETS, DEFAULT_CHALLENGE_TARGET} from '@/shared/match/challenge';
import {EVENT_TYPES} from '@/util/cubes/event_types';
import {TRPCError} from '@trpc/server';
import {createHash, randomUUID} from 'node:crypto';
import {z} from 'zod';

const challengeInput = z.object({id: z.uuid()});
const roundInput = challengeInput.extend({index: z.int().nonnegative()});
const cookieName = 'challenge_guest';

function guestPlayer(token: string): ChallengePlayer {
	return {guest: createHash('sha256').update(token).digest('hex')};
}

function currentPlayer(ctx: TRPCContext): ChallengePlayer | null {
	if (ctx.user) return {userId: ctx.user.id};
	const cookie = z.uuid().safeParse(ctx.req.cookies[cookieName]);
	return cookie.success ? guestPlayer(cookie.data) : null;
}

function joinAsPlayer(ctx: TRPCContext): ChallengePlayer {
	const player = currentPlayer(ctx);
	if (player) return player;
	const token = randomUUID();
	ctx.res.cookie(cookieName, token, {
		httpOnly: true,
		secure: ctx.req.secure || process.env.NODE_ENV === 'production',
		sameSite: 'lax',
		path: '/trpc',
		maxAge: 365 * 86400 * 1000,
	});
	return guestPlayer(token);
}

const playerProcedure = publicProcedure.use(({ctx, next}) => {
	const player = currentPlayer(ctx);
	if (!player) throw new TRPCError({code: 'FORBIDDEN', message: 'Join this challenge first.'});
	return next({ctx: {player}});
});

export const challengeRouter = router({
	create: publicProcedure
		.input(
			z.object({
				event: z
					.string()
					.refine((id) => Object.hasOwn(EVENT_TYPES, id) && id !== 'other')
					.default('333'),
				target: z.literal(CHALLENGE_TARGETS).default(DEFAULT_CHALLENGE_TARGET),
			}),
		)
		.mutation(({ctx, input}) => createChallenge(joinAsPlayer(ctx), input.event, input.target)),

	recent: publicProcedure.query(({ctx}) => {
		const player = currentPlayer(ctx);
		return player ? recentChallenges(player) : [];
	}),

	get: publicProcedure
		.input(challengeInput)
		.query(({ctx, input}) => getChallenge(input.id, currentPlayer(ctx))),

	join: publicProcedure
		.input(challengeInput)
		.mutation(({ctx, input}) => joinChallenge(input.id, joinAsPlayer(ctx))),

	start: playerProcedure
		.input(roundInput)
		.mutation(({ctx, input}) => startChallengeRound(input.id, ctx.player, input.index)),

	submit: playerProcedure
		.input(
			roundInput.extend({time: z.union([z.literal(-1), z.int().positive().max(86400000)])}),
		)
		.mutation(({ctx, input}) =>
			submitChallengeRound(input.id, ctx.player, input.index, input.time),
		),
});
