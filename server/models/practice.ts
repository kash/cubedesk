import type {PrismaClient} from '@/generated/prisma/client';
import {SmartTimingSource} from '@/generated/prisma/enums';
import {insertPracticeSolve} from '@/server/models/solve';
import {saveSolveGyro, smartGyroInput} from '@/server/models/solve_gyro';
import {recordDeletions} from '@/server/models/sync';
import {serializeSolveTimestamps} from '@/server/util/serialize';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';

export const practiceChange = z.object({
	id: z.string().min(1),
	deleted: z.boolean(),
	skipTrainer: z.boolean().optional(),
	includeTrainerSolves: z.boolean().optional(),
	create: z
		.object({
			session_id: z.string().nullish(),
			event_type: z.string(),
			scramble: z.string(),
			time: z.number(),
			raw_time: z.number().nullable(),
			started_at: z.number().int().nullable(),
			ended_at: z.number().int().nullable(),
			dnf: z.boolean(),
			plus_two: z.boolean(),
			notes: z.string().nullish(),
			inspection_time: z.number().nullish(),
			is_smart_cube: z.boolean(),
			smart_device_id: z.string().nullish(),
			smart_turns: z.string().nullish(),
			smart_turn_count: z.number().int().nullish(),
			smart_timing_source: z.enum(SmartTimingSource).nullish(),
			smart_gyro: smartGyroInput,
		})
		.optional(),
	patch: z.object({
		dnf: z.boolean().optional(),
		plus_two: z.boolean().optional(),
		notes: z.string().nullable().optional(),
	}),
});

export async function syncPracticeChange(
	db: PrismaClient,
	userId: string,
	{id, deleted, create, patch, skipTrainer, includeTrainerSolves}: z.infer<typeof practiceChange>,
) {
	const result = await db.$transaction(async (tx) => {
		const hash = randomUUID();
		const {sync_rev: rev} = await tx.userAccount.update({
			where: {id: userId},
			data: {
				sync_rev: {increment: 1},
				offline_hash: hash,
				last_solve_at: create ? new Date() : undefined,
			},
			select: {sync_rev: true},
		});
		const where = {
			id,
			user_id: userId,
			match_id: null,
			match_participant_id: null,
			game_session_id: null,
			from_timer: true,
		};
		if (deleted) {
			const {count} = await tx.solve.deleteMany({where});
			if (count) await recordDeletions(tx, userId, 'solve', [id], rev);
			return {hash, rev, refresh: false};
		}

		const existing = await tx.solve.findUnique({
			where,
			select: {dnf: true, plus_two: true, raw_time: true, is_smart_cube: true},
		});
		if (existing) {
			const dnf = patch.dnf ?? existing.dnf;
			const plusTwo = patch.plus_two ?? existing.plus_two;
			const time =
				patch.dnf !== undefined || patch.plus_two !== undefined
					? dnf
						? -1
						: (existing.raw_time ?? 0) + (plusTwo ? 2 : 0)
					: undefined;
			await tx.solve.update({where, data: {...patch, time, rev}});
			return {
				hash,
				rev,
				refresh: !!create,
				gyro: existing.is_smart_cube && create?.smart_gyro,
			};
		}

		if (
			!create ||
			(await tx.syncTombstone.findFirst({
				where: {user_id: userId, kind: 'solve', record_id: id},
			}))
		) {
			return {hash, rev, refresh: true};
		}

		const session =
			create.session_id &&
			(await tx.session.findUnique({
				where: {id: create.session_id, user_id: userId},
				select: {id: true},
			}));
		const destination =
			session ||
			(await tx.session.findFirst({
				where: {user_id: userId, name: 'Offline practice'},
				select: {id: true},
			})) ||
			(await tx.session.create({data: {name: 'Offline practice', user_id: userId, rev}}));
		const device =
			create.smart_device_id &&
			(await tx.smartDevice.findUnique({
				where: {id: create.smart_device_id, user_id: userId},
				select: {id: true},
			}));

		const {smart_gyro: gyro, ...solve} = create;
		const {saved, trainerSolves} = await insertPracticeSolve(
			tx,
			rev,
			userId,
			{
				...solve,
				id,
				session_id: destination.id,
				smart_device_id: device ? device.id : null,
			},
			skipTrainer,
		);
		return {
			hash,
			rev,
			refresh: !session || (!includeTrainerSolves && trainerSolves.length > 0),
			trainerSolves: includeTrainerSolves ? trainerSolves : undefined,
			gyro: saved.is_smart_cube && gyro,
		};
	});
	if (result.gyro) await saveSolveGyro(db, {id, is_smart_cube: true}, result.gyro);
	return {
		hash: result.hash,
		rev: result.rev,
		refresh: result.refresh,
		trainerSolves: result.trainerSolves?.map(serializeSolveTimestamps),
	};
}
