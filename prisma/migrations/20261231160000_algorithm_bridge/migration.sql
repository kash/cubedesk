BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '10s';

CREATE VIEW "bridge_solve" AS SELECT * FROM "solve";
CREATE VIEW "bridge_trainer_algorithm" AS SELECT * FROM "trainer_algorithm";
CREATE VIEW "bridge_trainer_catalog_state" AS SELECT * FROM "trainer_catalog_state";
CREATE VIEW "bridge_trainer_favorite" AS SELECT * FROM "trainer_favorite";
CREATE VIEW "bridge_trainer_progress" AS SELECT * FROM "trainer_progress";
CREATE VIEW "bridge_trainer_solution" AS SELECT * FROM "trainer_solution";
CREATE VIEW "bridge_custom_trainer" AS SELECT * FROM "custom_trainer";
CREATE VIEW "bridge_custom_trainer_like" AS SELECT * FROM "custom_trainer_like";
CREATE VIEW "bridge_custom_trainer_download" AS SELECT * FROM "custom_trainer_download";

DO $$
DECLARE
    target text;
    grantee_name text;
BEGIN
    FOREACH target IN ARRAY ARRAY[
        'solve', 'trainer_algorithm', 'trainer_catalog_state', 'trainer_favorite',
        'trainer_progress', 'trainer_solution', 'custom_trainer', 'custom_trainer_like',
        'custom_trainer_download'
    ] LOOP
        IF NOT EXISTS (
            SELECT FROM pg_class WHERE oid = target::regclass
                AND relkind = 'r' AND NOT relrowsecurity
        ) THEN
            RAISE EXCEPTION 'Expected ordinary table without row security: %', target;
        END IF;
        FOR grantee_name IN
            SELECT DISTINCT CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(a.grantee)) END
            FROM pg_class AS c CROSS JOIN LATERAL aclexplode(c.relacl) AS a
            WHERE c.oid = ('bridge_' || target)::regclass AND a.grantee <> c.relowner
        LOOP
            EXECUTE format('REVOKE ALL ON %I FROM %s', 'bridge_' || target, grantee_name);
        END LOOP;
    END LOOP;
END $$;

COMMIT;
