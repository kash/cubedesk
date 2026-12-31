import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {METRICS_HISTORY_DAYS} from '@/server/models/admin_metrics';
import {logger} from '@/server/services/logger';
import {
	acquireRedisLock,
	createRedisKey,
	getValueFromRedis,
	RedisNamespace,
	setKeyInRedis,
} from '@/server/services/redis';

const DAY_MS = 86_400_000;
const HISTORY_MS = METRICS_HISTORY_DAYS * DAY_MS;
const lastRunKey = createRedisKey(RedisNamespace.RETENTION, `last-success-${METRICS_HISTORY_DAYS}`);

async function scrub(
	table: Prisma.Sql,
	condition: Prisma.Sql,
	fields: Prisma.Sql,
	column = Prisma.sql`id`,
	start: Date | null = null,
) {
	let cursor: string | Date | null = start;
	let count = 0;
	const batchSize = 1000;
	for (;;) {
		const [batch] = await getPrisma().$queryRaw<
			{last_value: string | Date | null; changed: number}[]
		>`
			WITH scrubbed AS (
				UPDATE ${table} SET ${fields}
				WHERE id IN (
					SELECT id FROM ${table}
					WHERE ${cursor === null ? Prisma.empty : Prisma.sql`${column} >= ${cursor} AND`} (${condition})
					ORDER BY ${column} LIMIT ${batchSize}
				)
				RETURNING ${column} AS cursor_value
			)
			SELECT max(cursor_value) AS last_value, count(*)::int AS changed FROM scrubbed`;
		count += batch.changed;
		if (batch.changed < batchSize) return count;
		cursor = batch.last_value;
	}
}

function scrubDemos(cutoff: Date, from: Date | null, until?: Date) {
	const upperBound = until ? Prisma.sql`created_at < ${until} AND` : Prisma.empty;
	return scrub(
		Prisma.sql`demo_solve`,
		Prisma.sql`${upperBound} (ip_address IS NOT NULL OR raw_time IS NOT NULL OR scramble IS NOT NULL
			OR started_at IS NOT NULL OR ended_at IS NOT NULL OR event_type IS NOT NULL
			OR (demo_session_id <> '' AND (created_at < ${cutoff} OR demo_session_id !~ '^daily:[0-9a-f]{64}$')))`,
		Prisma.sql`ip_address = NULL, raw_time = NULL, scramble = NULL, event_type = NULL,
			started_at = NULL, ended_at = NULL, demo_session_id = CASE
				WHEN created_at < ${cutoff} OR demo_session_id = '' THEN ''
				WHEN demo_session_id ~ '^daily:[0-9a-f]{64}$' THEN demo_session_id
				ELSE 'daily:' || encode(sha256(convert_to(to_char(created_at, 'YYYY-MM-DD') || demo_session_id, 'UTF8')), 'hex')
			END`,
		Prisma.sql`created_at`,
		from,
	);
}

export async function minimizeHistoricalData(previousRun?: Date) {
	const cutoff = new Date(Date.now() - HISTORY_MS);
	const emailLogs = await scrub(
		Prisma.sql`email_log`,
		Prisma.sql`email <> '' OR subject <> '' OR vars <> '{}'`,
		Prisma.sql`email = '', subject = '', vars = '{}'`,
	);
	const adViews = await scrub(
		Prisma.sql`ad_view`,
		Prisma.sql`ip_address IS NOT NULL OR browser_session_id <> '' OR pathname <> ''`,
		Prisma.sql`ip_address = NULL, browser_session_id = '', pathname = ''`,
	);
	let demos: number;
	if (previousRun && previousRun > cutoff) {
		const previousCutoff = new Date(previousRun.getTime() - HISTORY_MS);
		const recent = new Date(previousRun.getTime() - DAY_MS);
		demos = await scrubDemos(cutoff, previousCutoff, cutoff);
		demos += await scrubDemos(cutoff, recent);
	} else {
		demos = await scrubDemos(cutoff, null);
	}
	return {emailLogs, adViews, demos};
}

export async function runRetention() {
	try {
		const now = new Date();
		const last = await getValueFromRedis(lastRunKey);
		const timestamp = last ? Date.parse(last) : NaN;
		const previous = timestamp <= now.getTime() ? new Date(timestamp) : undefined;
		if (previous && Math.floor(timestamp / DAY_MS) === Math.floor(now.getTime() / DAY_MS)) {
			return;
		}

		const lock = await acquireRedisLock(createRedisKey(RedisNamespace.RETENTION), 3_600_000);
		if (!lock) return;
		const counts = await minimizeHistoricalData(previous);
		await setKeyInRedis(lastRunKey, now.toISOString());
		logger.info('Minimized historical records', counts);
	} catch {
		logger.error('Could not minimize historical records');
	}
}
