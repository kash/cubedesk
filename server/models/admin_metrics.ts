import type {AdminSolveTotals} from '@/generated/prisma/client';
import type {AdminMetricsDay, AdminMetricsSnapshot, SolveCategory} from '@/types/admin-metrics';
import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';

const DAY_MS = 86_400_000;
const RANGE_TIMEOUT_MS = 30_000;
const SOLVE_TOTAL_TIMEOUT_MS = 600_000;
export const METRICS_HISTORY_DAYS = 90;

export function metricsWindow(cutoff: Date) {
	const today = new Date(cutoff);
	today.setUTCHours(0, 0, 0, 0);
	return {
		today,
		yesterday: new Date(today.getTime() - DAY_MS),
		week: new Date(today.getTime() - 7 * DAY_MS),
		month: new Date(today.getTime() - 30 * DAY_MS),
		start: new Date(today.getTime() - (METRICS_HISTORY_DAYS - 1) * DAY_MS),
	};
}

// Keep the exact production SQL available for EXPLAIN.
export function adminMetricsQueries(cutoff: Date) {
	const {start} = metricsWindow(cutoff);
	return {
		importDays: Prisma.sql`SELECT started_at::date::text AS date,
			count(*) FILTER (WHERE status = 'succeeded' AND completed_at < ${cutoff}) AS succeeded,
			count(*) FILTER (WHERE status = 'failed' AND completed_at < ${cutoff}) AS failed,
			count(*) FILTER (WHERE status = 'pending' OR completed_at >= ${cutoff}) AS pending
			FROM import_attempt WHERE started_at >= ${start} AND started_at < ${cutoff}
			GROUP BY 1 ORDER BY 1`,
		demoTotal: Prisma.sql`SELECT count(*) AS count FROM demo_solve WHERE created_at < ${cutoff}`,
		accountTotal: Prisma.sql`SELECT count(*) AS count FROM user_account WHERE created_at < ${cutoff}`,
		signupDays: Prisma.sql`SELECT created_at::date::text AS date, count(*) AS count
			FROM user_account WHERE created_at >= ${start} AND created_at < ${cutoff}
			GROUP BY 1 ORDER BY 1`,
	};
}

export function adminMetricsRangeQueries(start: Date, end: Date) {
	return {
		solveTotals: Prisma.sql`SELECT count(*) FILTER (WHERE NOT bulk) AS registered,
			count(*) FILTER (WHERE bulk) AS imported FROM solve
			WHERE source_solve_id IS NULL AND created_at >= ${start} AND created_at < ${end}`,
		demoTotal: Prisma.sql`SELECT count(*) AS count FROM demo_solve
			WHERE created_at >= ${start} AND created_at < ${end}`,
		accountTotal: Prisma.sql`SELECT count(*) AS count FROM user_account
			WHERE created_at >= ${start} AND created_at < ${end}`,
		// Reduce solves to user/activity/training session groups once. The same rows supply
		// volume, DAU/WAU/MAU and trainer usage, without overlapping scans
		// or DISTINCT sorts over 90 days of raw solves. Imports need only one group.
		solves: Prisma.sql`SELECT bulk, "userId", category,
			CASE WHEN category = 'trainer' THEN session END AS session,
			count(*) AS solves
			FROM (SELECT bulk,
				CASE WHEN NOT bulk THEN user_id END AS "userId",
				NULLIF(training_session_id, '') AS session,
				CASE WHEN bulk THEN NULL
					WHEN match_id IS NOT NULL THEN '1v1'
					WHEN NULLIF(trainer_name, '') IS NOT NULL
						OR NULLIF(training_session_id, '') IS NOT NULL THEN 'trainer'
					WHEN from_timer THEN 'timer' ELSE 'other' END AS category
				FROM bridge_solve WHERE source_solve_id IS NULL AND created_at >= ${start} AND created_at < ${end}) AS grouped
			GROUP BY 1, 2, 3, 4`,
		demos: Prisma.sql`SELECT NULLIF(demo_session_id, '') AS session, count(*) AS solves
			FROM demo_solve WHERE created_at >= ${start} AND created_at < ${end}
			GROUP BY 1`,
		matches: Prisma.sql`SELECT m.match_session_id AS session,
			array_agg(p.user_id) AS players
			FROM match m JOIN match_participant p ON p.match_id = m.id
			JOIN match_session ms ON ms.id = m.match_session_id
			WHERE m.started_at >= ${start} AND m.started_at < ${end} AND NOT m.aborted
				AND ms.match_type = 'HEAD_TO_HEAD' AND ms.max_players = 2
			GROUP BY m.id HAVING count(*) = 2`,
	};
}

function count(value: bigint | number): number {
	const result = Number(value);
	if (!Number.isSafeInteger(result)) throw new Error('Metrics count exceeds safe integer range');
	return result;
}

function isQueryTimeout(error: unknown): boolean {
	if (!(error instanceof Error)) return false;
	return (
		/statement timeout|transaction[\s\S]*expired/i.test(error.message) ||
		isQueryTimeout(error.cause)
	);
}

type SolveGroup = {
	bulk: boolean;
	userId: string | null;
	category: SolveCategory | null;
	session: string | null;
	solves: bigint;
};

type Totals = {registered: bigint; imported: bigint; count: bigint};

function noTotals(): Totals {
	return {registered: BigInt(0), imported: BigInt(0), count: BigInt(0)};
}

/** Rebuildable solely from existing records. No cache access or database writes. */
export async function buildAdminMetrics(
	cutoff = new Date(),
	db = getPrisma(),
	assertActive: () => void = () => {},
	baseline: AdminSolveTotals | null = null,
): Promise<AdminMetricsSnapshot> {
	const queries = adminMetricsQueries(cutoff);
	async function query<T>(
		name: string,
		sql: Prisma.Sql,
		options?: {timeoutMs?: number},
	): Promise<T[]> {
		assertActive();
		const timeoutMs = options?.timeoutMs ?? RANGE_TIMEOUT_MS;
		try {
			// One read-only query at a time, with no parallel workers competing with
			// application traffic. Settings never escape this pooled transaction.
			return await db.$transaction(
				async (tx) => {
					await tx.$executeRaw`SET TRANSACTION READ ONLY`;
					if (timeoutMs === SOLVE_TOTAL_TIMEOUT_MS) {
						await tx.$executeRaw`SET LOCAL statement_timeout = '600s'`;
					} else {
						await tx.$executeRaw`SET LOCAL statement_timeout = '30s'`;
					}
					await tx.$executeRaw`SET LOCAL max_parallel_workers_per_gather = 0`;
					await tx.$executeRaw`SET LOCAL TIME ZONE 'UTC'`;
					return tx.$queryRaw<T[]>(sql);
				},
				{
					timeout: timeoutMs === SOLVE_TOTAL_TIMEOUT_MS ? timeoutMs + 15_000 : 35_000,
					maxWait: 5_000,
				},
			);
		} catch (error) {
			throw new Error(`Admin metrics query ${name} failed: ${String(error)}`, {cause: error});
		}
	}

	async function* rangeQuery<T>(
		name: keyof ReturnType<typeof adminMetricsRangeQueries>,
		start: Date,
		end: Date,
	): AsyncGenerator<T[]> {
		if (end <= start) return;
		let rows: T[];
		try {
			rows = await query<T>(
				`${name} [${start.toISOString()}, ${end.toISOString()})`,
				adminMetricsRangeQueries(start, end)[name],
			);
		} catch (error) {
			// A busy day/import must not make every refresh fail at the same point.
			// Retry disjoint, smaller indexed ranges, never OFFSET or concurrent scans.
			const middle = new Date(Math.floor((start.getTime() + end.getTime()) / 2));
			if (!isQueryTimeout(error) || middle <= start || middle >= end) throw error;
			yield* rangeQuery<T>(name, start, middle);
			yield* rangeQuery<T>(name, middle, end);
			return;
		}
		yield rows;
	}

	async function firstCreatedAt(name: string, table: string): Promise<Date | null> {
		const [{first}] = await query<{first: Date | null}>(
			`${name} first date`,
			Prisma.sql`SELECT min(created_at) AS first FROM ${Prisma.raw(table)} WHERE created_at < ${cutoff}`,
		);
		return first;
	}

	// Walk weekly date ranges rather than retrying the same unbounded count forever.
	async function sumRanges(
		name: 'solveTotals' | 'demoTotal' | 'accountTotal',
		first: Date,
		until = cutoff,
	): Promise<Totals> {
		const result = noTotals();
		for (let from = first.getTime(); from < until.getTime(); from += 7 * DAY_MS) {
			const end = new Date(Math.min(from + 7 * DAY_MS, until.getTime()));
			for await (const rows of rangeQuery<Totals>(name, new Date(from), end)) {
				for (const row of rows) {
					result.registered += row.registered ?? BigInt(0);
					result.imported += row.imported ?? BigInt(0);
					result.count += row.count ?? BigInt(0);
				}
			}
		}
		return result;
	}

	async function total(name: 'demoTotal' | 'accountTotal'): Promise<Totals> {
		try {
			const [result] = await query<Totals>(name, queries[name]);
			return result;
		} catch (error) {
			if (!isQueryTimeout(error)) throw error;
		}
		const first = await firstCreatedAt(
			name,
			name === 'demoTotal' ? 'demo_solve' : 'user_account',
		);
		return first ? sumRanges(name, first) : noTotals();
	}

	async function solveTotals(until: Date): Promise<Totals> {
		if (baseline?.cutoff && baseline.cutoff <= until) {
			const added = await sumRanges('solveTotals', baseline.cutoff, until);
			return {
				registered: baseline.registered + added.registered,
				imported: baseline.imported + added.imported,
				count: BigInt(0),
			};
		}
		try {
			const [result] = await query<Totals>(
				'solveTotals',
				Prisma.sql`SELECT count(*) FILTER (WHERE NOT bulk) AS registered,
					count(*) FILTER (WHERE bulk) AS imported
					FROM solve WHERE source_solve_id IS NULL AND created_at < ${until}`,
				{timeoutMs: SOLVE_TOTAL_TIMEOUT_MS},
			);
			return result ?? noTotals();
		} catch (error) {
			if (!isQueryTimeout(error)) throw error;
		}
		const first = await firstCreatedAt('solveTotals', 'solve');
		return first ? sumRanges('solveTotals', first, until) : noTotals();
	}

	const {start, today, yesterday, week, month} = metricsWindow(cutoff);
	const solves = await solveTotals(baseline ? start : cutoff);
	const demo = await total('demoTotal');
	const accounts = await total('accountTotal');
	let dailyActive = 0;
	const weeklyUsers = new Set<string>();
	const monthlyUsers = new Set<string>();
	const days: AdminMetricsDay[] = [];
	for (let i = 0; i < METRICS_HISTORY_DAYS; i++) {
		const from = new Date(start.getTime() + i * DAY_MS);
		const end = new Date(Math.min(from.getTime() + DAY_MS, cutoff.getTime()));
		const day: AdminMetricsDay = {
			date: from.toISOString().slice(0, 10),
			solves: 0,
			imports: 0,
			importsSucceeded: 0,
			importsFailed: 0,
			importsPending: 0,
			activeUsers: 0,
			demoSolves: 0,
			demoSessions: 0,
			signups: 0,
			trainerSolves: 0,
			trainerSessions: 0,
			matches: 0,
			matchSessions: 0,
			matchPlayers: 0,
		};
		// Keep only one day's identities, plus distinct users for the rolling
		// windows. Dedupe across split batches, puzzles, and activities as well.
		const dailyUsers = new Set<string>();
		const dailyTrainerSessions = new Set<string>();
		for await (const rows of rangeQuery<SolveGroup>('solves', from, end)) {
			for (const row of rows) {
				if (row.bulk) {
					day.imports = count(day.imports + count(row.solves));
					continue;
				}
				day.solves = count(day.solves + count(row.solves));
				if (row.userId !== null) dailyUsers.add(row.userId);
				if (row.category !== 'trainer') continue;
				day.trainerSolves = count(day.trainerSolves + count(row.solves));
				if (row.session !== null) dailyTrainerSessions.add(row.session);
			}
		}
		day.activeUsers = dailyUsers.size;
		day.trainerSessions = dailyTrainerSessions.size;
		const demoSessions = new Set<string>();
		for await (const rows of rangeQuery<{session: string | null; solves: bigint}>(
			'demos',
			from,
			end,
		)) {
			for (const row of rows) {
				day.demoSolves = count(day.demoSolves + count(row.solves));
				if (row.session !== null) demoSessions.add(row.session);
			}
		}
		day.demoSessions = demoSessions.size;
		const matchSessions = new Set<string>();
		const matchPlayers = new Set<string>();
		for await (const rows of rangeQuery<{session: string; players: string[]}>(
			'matches',
			from,
			end,
		)) {
			for (const row of rows) {
				day.matches += 1;
				matchSessions.add(row.session);
				for (const player of row.players) matchPlayers.add(player);
			}
		}
		day.matchSessions = matchSessions.size;
		day.matchPlayers = matchPlayers.size;
		if (from < today) {
			const active = [
				...dailyUsers,
				...[...demoSessions].map((session) => `demo:${session}`),
			];
			if (from >= yesterday) dailyActive = active.length;
			for (const id of active) {
				if (from >= week) weeklyUsers.add(id);
				if (from >= month) monthlyUsers.add(id);
			}
		}
		if (baseline) {
			solves.registered += BigInt(day.solves);
			solves.imported += BigInt(day.imports);
		}
		days.push(day);
	}
	const signupDays = await query<{date: string; count: bigint}>('signupDays', queries.signupDays);
	const daysByDate = new Map(days.map((day) => [day.date, day]));
	for (const row of signupDays) daysByDate.get(row.date)!.signups = count(row.count);
	const importDays = await query<{
		date: string;
		succeeded: bigint;
		failed: bigint;
		pending: bigint;
	}>('importDays', queries.importDays);
	for (const row of importDays) {
		const day = daysByDate.get(row.date)!;
		day.importsSucceeded = count(row.succeeded);
		day.importsFailed = count(row.failed);
		day.importsPending = count(row.pending);
	}
	assertActive();
	return {
		version: 5,
		cutoff: cutoff.toISOString(),
		completedAt: new Date().toISOString(),
		totals: {
			registeredSolves: count(solves.registered),
			importedSolves: count(solves.imported),
			demoSolves: count(demo.count),
			accounts: count(accounts.count),
		},
		activeUsers: {
			daily: dailyActive,
			weekly: weeklyUsers.size,
			monthly: monthlyUsers.size,
		},
		days,
	};
}
