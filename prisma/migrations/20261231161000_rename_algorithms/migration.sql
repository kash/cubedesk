BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '10s';

DO $$
DECLARE
    target text;
BEGIN
    FOREACH target IN ARRAY ARRAY[
        'solve', 'trainer_algorithm', 'trainer_catalog_state', 'trainer_favorite',
        'trainer_progress', 'trainer_solution', 'custom_trainer', 'custom_trainer_like',
        'custom_trainer_download'
    ] LOOP
        IF NOT EXISTS (
            SELECT FROM pg_class AS t
            JOIN pg_depend AS d ON d.refclassid = 'pg_class'::regclass AND d.refobjid = t.oid
            JOIN pg_rewrite AS r ON d.classid = 'pg_rewrite'::regclass AND r.oid = d.objid
            JOIN pg_class AS v ON v.oid = r.ev_class
            WHERE t.oid = target::regclass AND t.relkind = 'r' AND NOT t.relrowsecurity
                AND v.oid = ('bridge_' || target)::regclass AND v.relkind = 'v'
                AND pg_relation_is_updatable(v.oid, false) & 28 = 28
                AND NOT EXISTS (
                    SELECT FROM pg_attribute AS a
                    WHERE a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped
                    AND NOT EXISTS (
                        SELECT FROM pg_attribute AS b
                        WHERE b.attrelid = v.oid AND b.attname = a.attname
                            AND b.atttypid = a.atttypid AND NOT b.attisdropped
                    )
                )
        ) THEN
            RAISE EXCEPTION 'Missing or incompatible bridge for %', target;
        END IF;
    END LOOP;
END $$;

LOCK TABLE "trainer_algorithm", "trainer_catalog_state", "trainer_favorite", "trainer_progress", "trainer_solution", "custom_trainer", "custom_trainer_like", "custom_trainer_download", "solve"
    IN ACCESS EXCLUSIVE MODE;

ALTER TABLE "trainer_algorithm" RENAME TO "algorithm";
ALTER TABLE "trainer_catalog_state" RENAME TO "algorithm_catalog_state";
ALTER TABLE "trainer_favorite" RENAME TO "algorithm_favorite";
ALTER TABLE "trainer_progress" RENAME TO "algorithm_progress";
ALTER TABLE "trainer_solution" RENAME TO "algorithm_solution";
ALTER TABLE "custom_trainer" RENAME TO "custom_algorithm";
ALTER TABLE "custom_trainer_like" RENAME TO "custom_algorithm_like";
ALTER TABLE "custom_trainer_download" RENAME TO "custom_algorithm_download";

ALTER TABLE "custom_algorithm_like" RENAME COLUMN "custom_trainer_id" TO "custom_algorithm_id";
ALTER TABLE "custom_algorithm_download" RENAME COLUMN "new_trainer_id" TO "new_algorithm_id";
ALTER TABLE "custom_algorithm_download" RENAME COLUMN "source_trainer_id" TO "source_algorithm_id";
ALTER TABLE "solve" RENAME COLUMN "trainer_name" TO "algorithm_id";
ALTER TABLE "solve" RENAME COLUMN "training_session_id" TO "drill_session_id";

DO $$
BEGIN
    IF EXISTS (
        SELECT FROM pg_constraint WHERE conrelid = 'custom_algorithm_download'::regclass AND contype = 'p'
    ) THEN
        ALTER TABLE "custom_algorithm_download" RENAME CONSTRAINT "custom_trainer_download_pkey" TO "custom_algorithm_download_pkey";
    END IF;
    IF EXISTS (
        SELECT FROM pg_constraint WHERE conrelid = 'custom_algorithm_like'::regclass AND contype = 'p'
    ) THEN
        ALTER TABLE "custom_algorithm_like" RENAME CONSTRAINT "custom_trainer_like_pkey" TO "custom_algorithm_like_pkey";
    END IF;
END $$;

ALTER TABLE "custom_algorithm" RENAME CONSTRAINT "custom_trainer_copy_of_id_fkey" TO "custom_algorithm_copy_of_id_fkey";
ALTER TABLE "custom_algorithm" RENAME CONSTRAINT "custom_trainer_pkey" TO "custom_algorithm_pkey";
ALTER TABLE "custom_algorithm" RENAME CONSTRAINT "custom_trainer_user_id_fkey" TO "custom_algorithm_user_id_fkey";
ALTER TABLE "custom_algorithm_download" RENAME CONSTRAINT "custom_trainer_download_creator_id_fkey" TO "custom_algorithm_download_creator_id_fkey";
ALTER TABLE "custom_algorithm_download" RENAME CONSTRAINT "custom_trainer_download_new_trainer_id_fkey" TO "custom_algorithm_download_new_algorithm_id_fkey";
ALTER TABLE "custom_algorithm_download" RENAME CONSTRAINT "custom_trainer_download_source_trainer_id_fkey" TO "custom_algorithm_download_source_algorithm_id_fkey";
ALTER TABLE "custom_algorithm_download" RENAME CONSTRAINT "custom_trainer_download_user_id_fkey" TO "custom_algorithm_download_user_id_fkey";
ALTER TABLE "custom_algorithm_like" RENAME CONSTRAINT "custom_trainer_like_creator_id_fkey" TO "custom_algorithm_like_creator_id_fkey";
ALTER TABLE "custom_algorithm_like" RENAME CONSTRAINT "custom_trainer_like_custom_trainer_id_fkey" TO "custom_algorithm_like_custom_algorithm_id_fkey";
ALTER TABLE "custom_algorithm_like" RENAME CONSTRAINT "custom_trainer_like_user_id_fkey" TO "custom_algorithm_like_user_id_fkey";
ALTER TABLE "algorithm" RENAME CONSTRAINT "trainer_algorithm_pkey" TO "algorithm_pkey";
ALTER TABLE "algorithm_catalog_state" RENAME CONSTRAINT "trainer_catalog_state_pkey" TO "algorithm_catalog_state_pkey";
ALTER TABLE "algorithm_favorite" RENAME CONSTRAINT "trainer_favorite_pkey" TO "algorithm_favorite_pkey";
ALTER TABLE "algorithm_favorite" RENAME CONSTRAINT "trainer_favorite_user_id_fkey" TO "algorithm_favorite_user_id_fkey";
ALTER TABLE "algorithm_progress" RENAME CONSTRAINT "trainer_progress_pkey" TO "algorithm_progress_pkey";
ALTER TABLE "algorithm_progress" RENAME CONSTRAINT "trainer_progress_user_id_fkey" TO "algorithm_progress_user_id_fkey";
ALTER TABLE "algorithm_solution" RENAME CONSTRAINT "trainer_solution_pkey" TO "algorithm_solution_pkey";
ALTER TABLE "algorithm_solution" RENAME CONSTRAINT "trainer_solution_user_id_fkey" TO "algorithm_solution_user_id_fkey";

ALTER INDEX "custom_trainer_download_creator_id_idx" RENAME TO "custom_algorithm_download_creator_id_idx";
ALTER INDEX "custom_trainer_download_new_trainer_id_idx" RENAME TO "custom_algorithm_download_new_algorithm_id_idx";
ALTER INDEX "custom_trainer_download_source_trainer_id_idx" RENAME TO "custom_algorithm_download_source_algorithm_id_idx";
ALTER INDEX "custom_trainer_download_user_id_idx" RENAME TO "custom_algorithm_download_user_id_idx";
ALTER INDEX "custom_trainer_like_creator_id_idx" RENAME TO "custom_algorithm_like_creator_id_idx";
ALTER INDEX "custom_trainer_like_custom_trainer_id_idx" RENAME TO "custom_algorithm_like_custom_algorithm_id_idx";
ALTER INDEX "custom_trainer_like_user_id_idx" RENAME TO "custom_algorithm_like_user_id_idx";
ALTER INDEX "custom_trainer_user_id_idx" RENAME TO "custom_algorithm_user_id_idx";
ALTER INDEX "solve_smart_trainer_case_key" RENAME TO "solve_smart_algorithm_case_key";
ALTER INDEX "trainer_algorithm_active_event_type_algo_type_idx" RENAME TO "algorithm_active_event_type_algo_type_idx";
ALTER INDEX "trainer_favorite_user_id_idx" RENAME TO "algorithm_favorite_user_id_idx";
ALTER INDEX "trainer_progress_user_id_cube_key_key" RENAME TO "algorithm_progress_user_id_cube_key_key";
ALTER INDEX "trainer_solution_user_id_cube_key_idx" RENAME TO "algorithm_solution_user_id_cube_key_idx";

COMMIT;
