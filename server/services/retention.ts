import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {METRICS_HISTORY_DAYS} from '@/server/models/admin_metrics';
import {logger} from '@/server/services/logger';
import {acquireRedisLock, createRedisKey, RedisNamespace} from '@/server/services/redis';

async function scrub(table: Prisma.Sql, condition: Prisma.Sql, fields: Prisma.Sql) {
	let cursor: string | null = null;
	let count = 0;
	const batchSize = 1000;
	for (;;) {
		const [batch] = await getPrisma().$queryRaw<{last_id: string | null; changed: number}[]>`
			WITH scrubbed AS (
				UPDATE ${table} SET ${fields}
				WHERE id IN (
					SELECT id FROM ${table}
					WHERE ${cursor === null ? Prisma.empty : Prisma.sql`id > ${cursor} AND`} (${condition})
					ORDER BY id LIMIT ${batchSize}
				)
				RETURNING id
			)
			SELECT max(id) AS last_id, count(*)::int AS changed FROM scrubbed`;
		count += batch.changed;
		if (batch.changed < batchSize) return count;
		cursor = batch.last_id;
	}
}

export async function minimizeHistoricalData() {
	const cutoff = new Date(Date.now() - METRICS_HISTORY_DAYS * 86400000);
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
	const demos = await scrub(
		Prisma.sql`demo_solve`,
		Prisma.sql`ip_address IS NOT NULL OR raw_time IS NOT NULL OR scramble IS NOT NULL
			OR started_at IS NOT NULL OR ended_at IS NOT NULL OR event_type IS NOT NULL
			OR (demo_session_id <> '' AND (created_at < ${cutoff} OR demo_session_id !~ '^daily:[0-9a-f]{64}$'))`,
		Prisma.sql`ip_address = NULL, raw_time = NULL, scramble = NULL, event_type = NULL,
			started_at = NULL, ended_at = NULL, demo_session_id = CASE
				WHEN created_at < ${cutoff} OR demo_session_id = '' THEN ''
				WHEN demo_session_id ~ '^daily:[0-9a-f]{64}$' THEN demo_session_id
				ELSE 'daily:' || encode(sha256(convert_to(to_char(created_at, 'YYYY-MM-DD') || demo_session_id, 'UTF8')), 'hex')
			END`,
	);
	return {emailLogs, adViews, demos};
}

export async function runRetention() {
	const lock = await acquireRedisLock(createRedisKey(RedisNamespace.RETENTION), 3600000);
	if (!lock) return;
	try {
		logger.info('Minimized historical records', await minimizeHistoricalData());
	} catch {
		logger.error('Could not minimize historical records');
	}
}
