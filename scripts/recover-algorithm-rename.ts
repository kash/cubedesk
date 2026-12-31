import {getPrisma} from '@/server/database';
import {execFileSync} from 'node:child_process';

const migration = '20261231161000_rename_algorithms';
const failedChecksum = '66051a3ac47f5561a644c894c0ee4d59ef01a376cac4668d9939fe5ea8416fc7';

async function recover(expectedStart: string) {
	const db = getPrisma();
	try {
		const failed = await db.$queryRaw<
			{
				migration_name: string;
				checksum: string;
				applied_steps_count: number;
				expected_start: boolean;
			}[]
		>`
			SELECT migration_name, checksum, applied_steps_count,
				started_at = ${expectedStart}::timestamptz AS expected_start
			FROM public._prisma_migrations
			WHERE finished_at IS NULL AND rolled_back_at IS NULL
		`;
		if (!failed.length) return;
		if (
			failed.length !== 1 ||
			failed[0].migration_name !== migration ||
			failed[0].checksum !== failedChecksum ||
			!failed[0].expected_start ||
			failed[0].applied_steps_count !== 0
		) {
			throw new Error('Unexpected failed migration');
		}

		const [state] = await db.$queryRaw<{rolled_back: boolean}[]>`
			WITH names(before_name, after_name) AS (VALUES
				('trainer_algorithm', 'algorithm'),
				('trainer_catalog_state', 'algorithm_catalog_state'),
				('trainer_progress', 'algorithm_progress'),
				('trainer_favorite', 'algorithm_favorite'),
				('trainer_solution', 'algorithm_solution'),
				('custom_trainer', 'custom_algorithm'),
				('custom_trainer_download', 'custom_algorithm_download'),
				('custom_trainer_like', 'custom_algorithm_like')
			), columns_to_rename(table_name, before_name, after_name) AS (VALUES
				('solve', 'trainer_name', 'algorithm_id'),
				('solve', 'training_session_id', 'drill_session_id'),
				('custom_trainer_download', 'new_trainer_id', 'new_algorithm_id'),
				('custom_trainer_download', 'source_trainer_id', 'source_algorithm_id'),
				('custom_trainer_like', 'custom_trainer_id', 'custom_algorithm_id')
			)
			SELECT NOT EXISTS (
				SELECT FROM names
				WHERE to_regclass('public.' || before_name) IS NULL
					OR to_regclass('public.bridge_' || before_name) IS NULL
					OR to_regclass('public.' || after_name) IS NOT NULL
			)
			AND to_regclass('public.bridge_solve') IS NOT NULL
			AND NOT EXISTS (
				SELECT FROM columns_to_rename c
				LEFT JOIN information_schema.columns old_col
					ON old_col.table_schema = 'public' AND old_col.table_name = c.table_name
					AND old_col.column_name = c.before_name
				LEFT JOIN information_schema.columns new_col
					ON new_col.table_schema = 'public' AND new_col.table_name = c.table_name
					AND new_col.column_name = c.after_name
				WHERE old_col.column_name IS NULL OR new_col.column_name IS NOT NULL
			)
			AND NOT EXISTS (
				SELECT FROM pg_constraint WHERE contype = 'p'
					AND conrelid IN ('public.custom_trainer_download'::regclass, 'public.custom_trainer_like'::regclass)
			) AS rolled_back
		`;
		if (!state.rolled_back) throw new Error('Cannot verify database rollback');
	} finally {
		await db.$disconnect();
	}

	execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'resolve', '--rolled-back', migration], {
		stdio: 'ignore',
	});
	console.log('Marked the original failed Algorithms migration as rolled back');
}

recover(process.argv[2]).catch(() => {
	console.error(
		'Could not verify and resolve the original Algorithms migration. Inspect migration history before retrying.',
	);
	process.exitCode = 1;
});
