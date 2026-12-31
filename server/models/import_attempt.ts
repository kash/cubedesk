import type {ImportAttempt, ImportSource, Prisma} from '@/generated/prisma/client';
import type {SessionInput} from '@/types/session';
import type {SolveInput} from '@/types/solve';
import {getPrisma} from '@/server/database';
import {prepareImportedSolves} from '@/server/models/solve';
import {nextSyncRev} from '@/server/models/sync';
import {bumpOfflineHash} from '@/server/models/user_account';
import {logger} from '@/server/services/logger';
import {importStartTimes, newImportSolves} from '@/shared/import';
import {TRPCError} from '@trpc/server';
import {createHash} from 'node:crypto';

const INSERT_BATCH_SIZE = 1000;
const TRANSACTION_TIMEOUT_MS = 120_000;
const TRANSACTION_WAIT_MS = 5_000;
const ATTEMPT_TIMEOUT_MS = TRANSACTION_TIMEOUT_MS + TRANSACTION_WAIT_MS + 30_000;

export interface ImportInput {
	attemptId: string;
	source: ImportSource;
	skipDuplicates?: boolean;
	sessions: SessionInput[];
	solves: SolveInput[];
}

function outcome(attempt: ImportAttempt) {
	return {
		attemptId: attempt.id,
		status: attempt.status,
		savedSessions: attempt.saved_sessions,
		savedSolves: attempt.saved_solves,
		failureCode: attempt.failure_code,
	};
}

async function selectSolves(tx: Prisma.TransactionClient, userId: string, input: ImportInput) {
	if (input.skipDuplicates === false) return input.solves;
	const starts = importStartTimes(input.solves);
	if (!starts.size) return input.solves;

	const existing = await tx.solve.findMany({
		where: {user_id: userId, from_timer: true, started_at: {in: [...starts]}},
		select: {
			started_at: true,
			event_type: true,
			raw_time: true,
			time: true,
			plus_two: true,
			scramble: true,
		},
	});
	return newImportSolves(input.solves, existing);
}

/** The unique attempt ID is claimed before any data is written; only its creator executes. */
export async function runImport(userId: string, input: ImportInput, db = getPrisma()) {
	const requestHash = createHash('sha256')
		.update(
			JSON.stringify({
				source: input.source,
				sessions: input.sessions,
				solves: input.solves,
				skipDuplicates: input.skipDuplicates,
			}),
		)
		.digest('hex');
	try {
		await db.importAttempt.create({
			data: {
				id: input.attemptId,
				user_id: userId,
				source: input.source,
				request_hash: requestHash,
				requested_sessions: input.sessions.length,
				requested_solves: input.solves.length,
			},
		});
	} catch (error) {
		if ((error as {code?: string}).code === 'P2002') {
			const existing = await db.importAttempt.findUniqueOrThrow({
				where: {id: input.attemptId},
			});
			if (existing.user_id !== userId || existing.request_hash !== requestHash) {
				throw new TRPCError({
					code: 'CONFLICT',
					message:
						'This import ID is already in use. Reload the import file to start a new attempt.',
				});
			}
			if (
				existing.status === 'pending' &&
				Date.now() - existing.started_at.getTime() > ATTEMPT_TIMEOUT_MS
			) {
				await db.importAttempt.updateMany({
					where: {id: input.attemptId, status: 'pending'},
					data: {
						status: 'failed',
						failure_code: 'IMPORT_INTERRUPTED',
						completed_at: new Date(),
					},
				});
				return outcome(
					await db.importAttempt.findUniqueOrThrow({where: {id: input.attemptId}}),
				);
			}
			return outcome(existing);
		}
		logger.error('Could not record import attempt', {
			userId,
			errorMessage: error instanceof Error ? error.message : String(error),
		});
		throw new TRPCError({
			code: 'INTERNAL_SERVER_ERROR',
			message: 'Unable to start import. Please try again.',
		});
	}

	try {
		const result = await db.$transaction(
			async (tx) => {
				const newIds = input.sessions
					.map((session) => session.id)
					.filter((id): id is string => Boolean(id));
				if (new Set(newIds).size !== newIds.length)
					throw new TRPCError({code: 'BAD_REQUEST', message: 'Duplicate session IDs'});
				const references = new Set(input.solves.map((solve) => solve.session_id));
				const externalIds = [...references].filter(
					(id): id is string => !!id && !newIds.includes(id),
				);
				const owned = externalIds.length
					? await tx.session.count({where: {id: {in: externalIds}, user_id: userId}})
					: 0;
				if (owned !== externalIds.length)
					throw new TRPCError({
						code: 'BAD_REQUEST',
						message: 'Invalid session reference',
					});
				const rev = await nextSyncRev(tx, userId);
				const solves = await selectSolves(tx, userId, input);
				const kept = new Set(solves.map((solve) => solve.session_id));
				const sessions = input.sessions
					.filter(({id}) => !references.has(id) || kept.has(id))
					.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
				if (sessions.length) {
					const [lastSession] = await tx.session.findMany({
						where: {user_id: userId},
						orderBy: {order: 'desc'},
						select: {order: true},
						take: 1,
					});
					const start = (lastSession?.order ?? -1) + 1;
					await tx.session.createMany({
						data: sessions.map((session, index) => ({
							...session,
							order: start + index,
							user_id: userId,
							rev,
						})),
					});
				}
				let savedSolves = 0;
				for (let i = 0; i < solves.length; i += INSERT_BATCH_SIZE) {
					const batch = solves.slice(i, i + INSERT_BATCH_SIZE);
					const rows = prepareImportedSolves(userId, batch).map(
						({trainer_name, ...solve}) => ({...solve, algorithm_id: trainer_name}),
					);
					savedSolves += await tx.$executeRaw`
						INSERT INTO solve (
							id, user_id, time, raw_time, event_type, scramble, session_id,
							started_at, ended_at, dnf, plus_two, notes, algorithm_id, bulk,
							inspection_time, is_smart_cube, smart_turns, smart_turn_count, phase_splits_ms, from_timer, rev
						)
						SELECT id, user_id, time, raw_time, event_type, scramble, session_id,
							started_at, ended_at, dnf, plus_two, notes, algorithm_id, bulk,
							inspection_time, is_smart_cube, smart_turns, smart_turn_count, phase_splits_ms, from_timer, ${rev}
						FROM json_populate_recordset(NULL::solve, ${JSON.stringify(rows)}::json)
					`;
				}
				if (savedSolves || sessions.length) await bumpOfflineHash(tx, userId);
				if (savedSolves > 0)
					await tx.userFeatureState.upsert({
						where: {user_id: userId},
						create: {user_id: userId, import_prompt_hidden: true},
						update: {import_prompt_hidden: true},
					});
				return tx.importAttempt.update({
					where: {id: input.attemptId, status: 'pending'},
					data: {
						status: 'succeeded',
						saved_sessions: sessions.length,
						saved_solves: savedSolves,
						completed_at: new Date(),
					},
				});
			},
			{timeout: TRANSACTION_TIMEOUT_MS, maxWait: TRANSACTION_WAIT_MS},
		);
		return outcome(result);
	} catch (error) {
		const failureCode =
			error instanceof TRPCError && error.code === 'BAD_REQUEST'
				? 'INVALID_SESSION_REFERENCE'
				: 'IMPORT_FAILED';
		logger.error('Import failed', {
			attemptId: input.attemptId,
			userId,
			failureCode,
			errorMessage: error instanceof Error ? error.message : String(error),
		});
		// Conditional update preserves success if the transaction committed but its response was lost.
		await db.importAttempt.updateMany({
			where: {id: input.attemptId, status: 'pending'},
			data: {status: 'failed', failure_code: failureCode, completed_at: new Date()},
		});
		return outcome(await db.importAttempt.findUniqueOrThrow({where: {id: input.attemptId}}));
	}
}
