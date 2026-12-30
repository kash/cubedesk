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
const deviceId = z.string().min(1).max(128);
const withCube = daily.extend({deviceId});
const solution = z.object({
	deviceId,
	turns: z
		.string()
		.max(8192)
		.regex(/^0[URFDLB][2']?(?: \d{1,8}[URFDLB][2']?)+$/),
});

export const dailyScrambleRouter = router({
	today: protectedProcedure.query(({ctx}) => getDaily(ctx.user.id)),

	board: protectedProcedure
		.input(daily)
		.query(({ctx, input}) => getDailyBoard(ctx.user.id, input.day)),

	reveal: protectedProcedure
		.input(withCube)
		.mutation(({ctx, input}) => revealDaily(ctx.user.id, input.day, input.deviceId)),

	start: protectedProcedure
		.input(withCube)
		.mutation(({ctx, input}) => startDaily(ctx.user.id, input.day, input.deviceId)),

	finish: protectedProcedure
		.input(daily.extend({solution: solution.nullable()}))
		.mutation(({ctx, input}) => finishDaily(ctx.user.id, input.day, input.solution)),

	submit: protectedProcedure
		.input(daily.extend({penalty: z.enum(['+2', 'DNF']).nullable()}))
		.mutation(({ctx, input}) => submitDaily(ctx.user.id, input.day, input.penalty)),
});
