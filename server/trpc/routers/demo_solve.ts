import {demoImportInput, importDemoSolves} from '@/server/models/demo_import';
import {protectedProcedure, publicProcedure, router} from '@/server/trpc/trpc';
import {createHash} from 'node:crypto';
import {z} from 'zod';

const demoSolveInputSchema = z.object({demo_session_id: z.string()});

export const demoSolveRouter = router({
	import: protectedProcedure
		.input(demoImportInput)
		.mutation(({ctx, input}) => importDemoSolves(ctx.prisma, ctx.user.id, input)),
	create: publicProcedure.input(demoSolveInputSchema).mutation(async ({ctx, input}) => {
		const day = new Date().toISOString().slice(0, 10);
		const session = createHash('sha256').update(day + input.demo_session_id).digest('hex');
		return ctx.prisma.demoSolve.create({
			data: {demo_session_id: 'daily:' + session},
			select: {id: true},
		});
	}),
});
