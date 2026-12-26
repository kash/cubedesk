import {deleteImage, uploadImageWithFile} from '@/server/models/image';
import {getOrCreateUserProfile, updateUserProfile} from '@/server/models/profile';
import {createProfileView} from '@/server/models/profile_view';
import {getUserTopAverages, getUserTopSolves} from '@/server/models/top_solve';
import {getUserByUsername} from '@/server/models/user_account';
import {logger} from '@/server/services/logger';
import {allowView} from '@/server/services/rate_limit';
import {protectedProcedure, publicProcedure, router} from '@/server/trpc/trpc';
import {imageUploadInput, prepareImage} from '@/server/util/image';
import {serializeSolveTimestamps} from '@/server/util/serialize';
import {TRPCError} from '@trpc/server';
import {z} from 'zod';

const profileText = z.string().max(250).nullish();
const profileLink = profileText.refine((link) => !link || /^https:\/\/\S+$/i.test(link), {
	message: 'Links must start with https://',
});

const profileInput = z.object({
	bio: profileText,
	favorite_event: profileText,
	main_three_cube: profileText,
	three_goal: profileText,
	three_method: profileText,
	reddit_link: profileLink,
	twitch_link: profileLink,
	youtube_link: profileLink,
	twitter_link: profileLink,
});

export const profileRouter = router({
	get: publicProcedure
		.input(
			z.object({
				username: z.string(),
			}),
		)
		.query(async ({ctx, input}) => {
			const profileUser = await getUserByUsername(input.username);

			if (!profileUser) {
				throw new TRPCError({
					code: 'NOT_FOUND',
					message: 'Could not find user with username',
				});
			}

			const [profile, topSolves, topAverages] = await Promise.all([
				getOrCreateUserProfile(profileUser),
				getUserTopSolves(profileUser),
				getUserTopAverages(profileUser),
			]);

			if (
				ctx.user?.id !== profileUser.id &&
				(await allowView('profile', profile.id, ctx.ipAddress, ctx.user?.id))
			) {
				createProfileView(profile, profileUser, ctx.user).catch((error) => {
					logger.warn('Could not record profile view', {error});
				});
			}

			// Solve rows carry BigInt timestamps that can't be JSON-serialized
			return {
				...profile,
				top_solves: topSolves.map((ts) => ({
					...ts,
					solve: ts.solve ? serializeSolveTimestamps(ts.solve) : ts.solve,
				})),
				top_averages: topAverages.map((ta) => ({
					...ta,
					solve_1: ta.solve_1 ? serializeSolveTimestamps(ta.solve_1) : ta.solve_1,
					solve_2: ta.solve_2 ? serializeSolveTimestamps(ta.solve_2) : ta.solve_2,
					solve_3: ta.solve_3 ? serializeSolveTimestamps(ta.solve_3) : ta.solve_3,
					solve_4: ta.solve_4 ? serializeSolveTimestamps(ta.solve_4) : ta.solve_4,
					solve_5: ta.solve_5 ? serializeSolveTimestamps(ta.solve_5) : ta.solve_5,
				})),
			};
		}),

	update: protectedProcedure
		.input(
			z.object({
				input: profileInput,
			}),
		)
		.mutation(async ({ctx, input}) => {
			const profile = await getOrCreateUserProfile(ctx.user);
			await updateUserProfile(profile, input.input);

			return getOrCreateUserProfile(ctx.user);
		}),

	uploadPfp: protectedProcedure.input(imageUploadInput).mutation(async ({ctx, input}) => {
		const upload = await prepareImage(input.data, 400);
		const profile = await getOrCreateUserProfile(ctx.user);
		const image = await uploadImageWithFile(ctx.user.id, upload);
		await updateUserProfile(profile, {pfp_image_id: image.id});
		if (profile.pfp_image) {
			await deleteImage(profile.pfp_image);
		}
		return image;
	}),

	uploadHeader: protectedProcedure.input(imageUploadInput).mutation(async ({ctx, input}) => {
		const upload = await prepareImage(input.data, 1700);
		const profile = await getOrCreateUserProfile(ctx.user);
		const image = await uploadImageWithFile(ctx.user.id, upload);
		await updateUserProfile(profile, {header_image_id: image.id});
		if (profile.header_image) {
			await deleteImage(profile.header_image);
		}
		return image;
	}),
});
