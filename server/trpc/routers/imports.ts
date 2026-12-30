import {ImportSource} from '@/generated/prisma/enums';
import {runImport} from '@/server/models/import_attempt';
import {sessionInputSchema} from '@/server/trpc/routers/session';
import {solveInputSchema} from '@/server/trpc/routers/solve';
import {protectedProcedure, router} from '@/server/trpc/trpc';
import {MAX_IMPORT_SESSIONS, MAX_IMPORT_SOLVES} from '@/shared/request_limits';
import {z} from 'zod';

export const importInputSchema = z
	.object({
		attemptId: z.uuid(),
		source: z.enum(ImportSource),
		skipDuplicates: z.boolean().optional(),
		sessions: z
			.array(sessionInputSchema)
			.max(MAX_IMPORT_SESSIONS, 'Import at most 1,000 sessions at a time.'),
		// Imported historical data must not attach to another user's matches or devices.
		solves: z
			.array(
				solveInputSchema
					.omit({
						game_session_id: true,
						training_session_id: true,
						smart_device_id: true,
						match_id: true,
						match_participant_id: true,
					})
					.extend({
						time: z.number(),
						phase_splits_ms: z.array(z.int32().nonnegative()).max(100).optional(),
					})
					.refine(
						({phase_splits_ms, raw_time}) =>
							!phase_splits_ms?.length ||
							(raw_time != null &&
								phase_splits_ms.every(
									(split, i, splits) =>
										split >= (splits[i - 1] ?? 0) &&
										split <= Math.round(raw_time * 1000),
								)),
						{path: ['phase_splits_ms'], message: 'Invalid phase splits'},
					)
					.refine(
						(solve) => solve.time >= 0 || (solve.dnf === true && solve.time === -1),
						{
							path: ['time'],
							message: 'Time must be non-negative unless the solve is a DNF',
						},
					),
			)
			.max(MAX_IMPORT_SOLVES, 'Import at most 100,000 solves at a time.'),
	})
	.refine((input) => input.sessions.length > 0 || input.solves.length > 0, 'No data to import')
	.refine(
		(input) =>
			input.source === 'cubedesk' || input.solves.every((solve) => solve.event_type?.trim()),
		'Choose an event for each imported session.',
	);

export const importsRouter = router({
	run: protectedProcedure
		.input(importInputSchema)
		.mutation(({ctx, input}) => runImport(ctx.user.id, input)),
});
