import {
	deleteTimerBackground,
	getTimerBackground,
	uploadTimerBackgroundWithFile,
} from '@/server/models/timer_background';
import {logger} from '@/server/services/logger';
import {protectedProcedure, router} from '@/server/trpc/trpc';
import {imageUploadInput, prepareImage} from '@/server/util/image';
import {TRPCError} from '@trpc/server';

export const timerBackgroundRouter = router({
	delete: protectedProcedure.mutation(async ({ctx}) => {
		const background = await getTimerBackground(ctx.user);
		if (!background) {
			throw new TRPCError({code: 'BAD_REQUEST', message: 'No background to delete'});
		}

		await deleteTimerBackground(background);
		return background;
	}),

	upload: protectedProcedure.input(imageUploadInput).mutation(async ({ctx, input}) => {
		const upload = await prepareImage(input.data, 2000);
		const background = await getTimerBackground(ctx.user);
		if (background) {
			await deleteTimerBackground(background);
		}

		try {
			return await uploadTimerBackgroundWithFile(ctx.user.id, upload);
		} catch (error) {
			logger.warn('Failed to upload timer background', {error});
			throw new TRPCError({
				code: 'INTERNAL_SERVER_ERROR',
				message: 'Could not save timer background.',
			});
		}
	}),
});
