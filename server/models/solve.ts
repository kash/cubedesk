import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {BULK_SYNC_TX, recordDeletions, withSyncRev} from '@/server/models/sync';
import {publicUserInclude} from '@/server/models/user_account';
import {
	getHistoryMethod,
	needsMethodHistory,
	prepareSmartSolve,
} from '@/server/util/solve/solve_method';
import {generateId, generateUUID} from '@/shared/code';
import {sanitizeSolve} from '@/shared/solve';
import {Solve, SolveInput, SolveMethod} from '@/types/solve';
import uniqid from 'uniqid';

// Conditions identifying non-drill solves; combine with OR
export const drillExceptions: Prisma.SolveWhereInput[] = [
	{
		trainer_name: null,
	},
	{
		trainer_name: '',
	},
];

// The fields clients keep in their local copy of a user's solves
export const miniSolveSelect = {
	id: true,
	time: true,
	raw_time: true,
	phase_splits_ms: true,
	notes: true,
	event_type: true,
	session_id: true,
	trainer_name: true,
	source_solve_id: true,
	bulk: true,
	scramble: true,
	from_timer: true,
	training_session_id: true,
	dnf: true,
	plus_two: true,
	is_smart_cube: true,
	created_at: true,
	started_at: true,
	ended_at: true,
} satisfies Prisma.SolveSelect;

export const solveSummarySelect = {
	time: true,
	event_type: true,
	scramble: true,
	dnf: true,
	plus_two: true,
	ended_at: true,
} satisfies Prisma.SolveSelect;

export async function getRecent333Median(userId: string) {
	const now = Date.now();
	const solves = await getPrisma().solve.findMany({
		where: {
			user_id: userId,
			event_type: '333',
			started_at: {gte: now - 30 * 24 * 60 * 60 * 1000, lte: now},
			dnf: false,
			bulk: false,
			time: {gte: 2, lte: 120},
			OR: [{from_timer: true}, {match_participant_id: {not: null}}],
		},
		orderBy: {started_at: 'desc'},
		select: {time: true},
		take: 25,
	});

	if (solves.length < 5) return null;
	const times = solves.map(({time}) => time).sort((a, b) => a - b);
	const middle = Math.floor(times.length / 2);
	return times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2;
}

export function getSolveByShareCode(shareCode: string) {
	return getPrisma().solve.findUnique({
		where: {share_code: shareCode},
		select: {
			...solveSummarySelect,
			source_solve_id: true,
			id: true,
			user_id: true,
			session_id: true,
			trainer_name: true,
			started_at: true,
			is_smart_cube: true,
			raw_time: true,
			smart_turns: true,
			smart_method: true,
			smart_turn_count: true,
			inspection_time: true,
			user: {
				select: {
					username: true,
					verified: true,
					profile: {select: {pfp_image: {select: {storage_path: true}}}},
				},
			},
		},
	});
}

export function getBasicSolve(id: string, userId: string) {
	return getPrisma().solve.findUnique({
		where: {id, user_id: userId},
		omit: {share_code: true},
	});
}

export function getOwnedSolve(id: string, userId: string) {
	return getPrisma().solve.findUnique({
		where: {id, user_id: userId},
		include: {user: publicUserInclude, smart_device: true},
	});
}

const METHOD_HISTORY_SIZE = 50;

type SessionSolve = Pick<
	Prisma.SolveGetPayload<object>,
	'user_id' | 'session_id' | 'event_type' | 'trainer_name' | 'started_at'
>;

function findSessionSmartSolves(solve: SessionSolve, direction: 'lt' | 'gt', take: number) {
	if (!solve.started_at || !solve.session_id) return [];

	return getPrisma().solve.findMany({
		where: {
			user_id: solve.user_id,
			session_id: solve.session_id,
			event_type: solve.event_type,
			trainer_name: solve.trainer_name,
			started_at: {[direction]: solve.started_at},
			is_smart_cube: true,
			smart_turns: {not: null},
			dnf: false,
			time: {gt: 0},
		},
		select: {
			event_type: true,
			is_smart_cube: true,
			smart_turns: true,
			smart_method: true,
			source_solve_id: true,
			time: true,
		},
		orderBy: {started_at: direction === 'lt' ? 'desc' : 'asc'},
		take,
	});
}

type SessionSmartSolves = Awaited<ReturnType<typeof findSessionSmartSolves>>;

async function getSessionMethod(solve: SessionSolve, earlier?: SessionSmartSolves) {
	const before = earlier ?? (await findSessionSmartSolves(solve, 'lt', METHOD_HISTORY_SIZE));
	const missing = METHOD_HISTORY_SIZE - before.length;
	const after = missing > 0 ? await findSessionSmartSolves(solve, 'gt', missing) : [];
	return getHistoryMethod([...before, ...after]);
}

export async function getUsualSolveMethod(
	solve: SessionSolve & Parameters<typeof needsMethodHistory>[0],
) {
	return needsMethodHistory(solve) ? getSessionMethod(solve) : null;
}

export async function getSmartSolveHistory(id: string, userId: string) {
	const solve = await getPrisma().solve.findUnique({
		where: {id, user_id: userId, is_smart_cube: true},
		select: {
			user_id: true,
			session_id: true,
			event_type: true,
			started_at: true,
			trainer_name: true,
			smart_method: true,
		},
	});
	if (!solve) return {solves: [], usual: null};

	const solves = await findSessionSmartSolves(solve, 'lt', METHOD_HISTORY_SIZE);
	return {solves, usual: solve.smart_method ?? (await getSessionMethod(solve, solves))};
}

export async function setSolveMethod(id: string, userId: string, method: SolveMethod) {
	const {count} = await getPrisma().solve.updateMany({
		where: {id, user_id: userId, is_smart_cube: true},
		data: {smart_method: method},
	});
	return count > 0;
}

export async function shareSolve(id: string, userId: string) {
	const where = {id, user_id: userId};
	const db = getPrisma();
	await db.solve.updateMany({
		where: {...where, share_code: null},
		data: {share_code: generateId(22)},
	});
	return db.solve.findUnique({where, select: {share_code: true}});
}

// Solve inputs use null for "absent", but Prisma's non-nullable columns
// (time, dnf, etc.) only accept undefined for "leave as is / use default"
function toSolveWriteData(solve: Partial<SolveInput>) {
	return {
		...solve,
		id: solve.id ?? undefined,
		time: solve.time ?? undefined,
		dnf: solve.dnf ?? undefined,
		plus_two: solve.plus_two ?? undefined,
		bulk: solve.bulk ?? undefined,
		from_timer: solve.from_timer ?? undefined,
		is_smart_cube: solve.is_smart_cube ?? undefined,
	};
}

function requireSolveTime(solve: Partial<SolveInput>): number {
	if (solve.time == null) {
		throw new Error('Cannot save a solve without a time');
	}

	return solve.time;
}

export function updateSolve(userId: string, id: string, solve: Partial<SolveInput>) {
	solve = sanitizeSolve(solve);

	return withSyncRev(userId, (tx, rev) =>
		tx.solve.update({
			where: {id, user_id: userId, match_id: null, match_participant_id: null},
			data: {
				...toSolveWriteData(solve),
				plus_two: solve.plus_two ?? false,
				dnf: solve.dnf ?? false,
				id,
				rev,
			},
		}),
	);
}

export function prepareImportedSolves(userId: string, solves: SolveInput[]) {
	const data: Prisma.SolveCreateManyInput[] = [];
	for (let i = 0; i < solves.length; i += 1) {
		let solve = solves[i];
		const id = generateUUID();
		solve = sanitizeSolve(solve);

		data.push({
			...toSolveWriteData(solve),
			time: requireSolveTime(solve),
			bulk: true,
			phase_splits_ms: solve.phase_splits_ms ?? [],
			started_at: Number.isFinite(solve.started_at) ? solve.started_at : null,
			ended_at: Number.isFinite(solve.ended_at) ? solve.ended_at : null,
			id,
			user_id: userId,
		});
	}

	return data;
}

export function insertSolve(
	tx: Prisma.TransactionClient,
	rev: number,
	userId: string,
	input: SolveInput,
) {
	const solve = sanitizeSolve(input);
	return tx.solve.create({
		data: {
			...toSolveWriteData(solve),
			time: requireSolveTime(solve),
			id: input.id || uniqid('s-'),
			user_id: userId,
			rev,
		},
	});
}

export async function insertPracticeSolve(
	tx: Prisma.TransactionClient,
	rev: number,
	userId: string,
	input: SolveInput,
	skipTrainer = false,
) {
	const {solve, algorithmCases} = prepareSmartSolve(input);
	const saved = await insertSolve(tx, rev, userId, solve);
	if (!saved.from_timer || saved.dnf || skipTrainer || !algorithmCases.length) {
		return {saved, trainerSolves: []};
	}

	const settings = await tx.setting.findUnique({
		where: {user_id: userId},
		select: {record_smart_cube_cases: true},
	});
	if (settings?.record_smart_cube_cases === false) return {saved, trainerSolves: []};

	const end = Number(saved.ended_at) || saved.created_at.getTime();
	const trainerSolves = await tx.solve.createManyAndReturn({
		select: miniSolveSelect,
		data: algorithmCases.map(({endOffsetMs, ...entry}) => ({
			...entry,
			user_id: userId,
			source_solve_id: saved.id,
			event_type: saved.event_type,
			from_timer: false,
			is_smart_cube: true,
			smart_device_id: saved.smart_device_id,
			smart_timing_source: saved.smart_timing_source,
			started_at: end - endOffsetMs - Math.round(entry.time * 1000),
			ended_at: end - endOffsetMs,
			rev,
		})),
	});
	return {saved, trainerSolves};
}

export function createSolve(userId: string, input: SolveInput) {
	return withSyncRev(userId, async (tx, rev) => {
		const {saved} = await insertPracticeSolve(tx, rev, userId, input);
		return saved;
	});
}

export function deleteSolve(solve: Pick<Solve, 'id' | 'user_id'>) {
	return withSyncRev(solve.user_id, async (tx, rev) => {
		const deleted = await tx.solve.delete({
			where: {id: solve.id, user_id: solve.user_id, match_id: null},
		});
		await recordDeletions(tx, solve.user_id, 'solve', [solve.id], rev);

		return deleted;
	});
}

export async function bulkDeleteSolves(userId: string, solveIds: string[]) {
	const count = await withSyncRev(
		userId,
		(tx, rev) => tx.$executeRaw`
        WITH deleted AS (
            DELETE FROM solve
            WHERE user_id = ${userId} AND match_id IS NULL
              AND id IN (${Prisma.join(solveIds)})
            RETURNING id
        )
        INSERT INTO sync_tombstone (user_id, kind, record_id, rev)
        SELECT ${userId}, 'solve', id, ${rev}
        FROM deleted
	`,
		BULK_SYNC_TX,
	);

	return {count};
}

export function bulkUpdateSolves(
	userId: string,
	solveIds: string[],
	data: Prisma.SolveUncheckedUpdateManyInput,
) {
	return withSyncRev(
		userId,
		(tx, rev) =>
			tx.solve.updateMany({
				where: {
					user_id: userId,
					match_id: null,
					id: {
						in: solveIds,
					},
				},
				data: {...data, rev},
			}),
		BULK_SYNC_TX,
	);
}

export function bulkDnfSolves(userId: string, solveIds: string[]): Promise<number> {
	return withSyncRev(
		userId,
		(tx, rev) => tx.$executeRaw`
        UPDATE
            solve
        SET dnf = TRUE, "time" = -1, rev = ${rev}
		WHERE user_id = ${userId} AND match_id IS NULL
		  	AND id IN (${Prisma.join(solveIds)})
	`,
		BULK_SYNC_TX,
	);
}

export function bulkPlusTwoSolves(userId: string, solveIds: string[]): Promise<number> {
	// A DNF stays a DNF, so its time remains -1
	return withSyncRev(
		userId,
		(tx, rev) => tx.$executeRaw`
        UPDATE
            solve
        SET plus_two = TRUE,
            "time" = CASE WHEN dnf THEN -1 ELSE raw_time + 2 END,
            rev = ${rev}
		WHERE user_id = ${userId} AND match_id IS NULL
		  	AND id IN (${Prisma.join(solveIds)})
	`,
		BULK_SYNC_TX,
	);
}

export function bulkOkSolves(userId: string, solveIds: string[]): Promise<number> {
	return withSyncRev(
		userId,
		(tx, rev) => tx.$executeRaw`
        UPDATE
            solve
        SET "time" = raw_time,
            dnf = false,
            plus_two = false,
            rev = ${rev}
		WHERE user_id = ${userId} AND match_id IS NULL AND id IN (${Prisma.join(solveIds)})
	`,
		BULK_SYNC_TX,
	);
}
