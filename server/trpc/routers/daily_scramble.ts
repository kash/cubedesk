import {
	finishDaily,
	getDaily,
	getDailyBoard,
	revealDaily,
	startDaily,
	submitDaily,
} from '@/server/models/daily_scramble';
import {protectedProcedure, router} from '@/server/trpc/trpc';
import {z} from 'zod';

const daily = z.object({day: z.int().nonnegative()});

export const dailyScrambleRouter = router({
	today: protectedProcedure.query(({ctx}) => getDaily(ctx.user.id)),

	board: protectedProcedure
		.input(daily)
		.query(({ctx, input}) => getDailyBoard(ctx.user.id, input.day)),

	reveal: protectedProcedure
		.input(daily)
		.mutation(({ctx, input}) => revealDaily(ctx.user.id, input.day)),

	start: protectedProcedure
		.input(daily)
		.mutation(({ctx, input}) => startDaily(ctx.user.id, input.day)),

	finish: protectedProcedure
		.input(daily.extend({ms: z.int().nonnegative().max(86_400_000), plusTwo: z.boolean()}))
		.mutation(({ctx, input}) => finishDaily(ctx.user.id, input.day, input.ms, input.plusTwo)),

	submit: protectedProcedure
		.input(daily.extend({penalty: z.enum(['+2', 'DNF']).nullable()}))
		.mutation(({ctx, input}) => submitDaily(ctx.user.id, input.day, input.penalty)),
});
