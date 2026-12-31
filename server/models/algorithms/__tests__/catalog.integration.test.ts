import 'dotenv/config';
import {PrismaClient} from '@/generated/prisma/client';
import {
	CATALOG_ID,
	importCatalog,
	previewCatalogImport,
	saveCatalogAlgorithm,
} from '@/server/models/algorithms/catalog';
import {catalogCsv} from '@/server/models/algorithms/test-fixtures/catalog-csv';
import {PrismaPg} from '@prisma/adapter-pg';

// Opt-in: real PostgreSQL transactions in an isolated schema, never the app catalog.
const suite =
	(process.env.ALGORITHM_DB_TESTS ?? process.env.TRAINER_DB_TESTS) === '1'
		? describe
		: describe.skip;
suite('algorithm catalog PostgreSQL integration', () => {
	const schema = `algorithm_catalog_test_${process.pid}_${Date.now()}`;
	let setupDb: PrismaClient;
	let db: PrismaClient;
	const csv = catalogCsv;
	beforeAll(async () => {
		const connectionString = process.env.DATABASE_URL!;
		if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(connectionString).hostname))
			throw new Error('Catalog integration tests require local PostgreSQL');
		setupDb = new PrismaClient({adapter: new PrismaPg({connectionString})});
		await setupDb.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
		db = new PrismaClient({
			adapter: new PrismaPg(
				{connectionString, options: `-c search_path=${schema}`},
				{schema},
			),
		});
		for (const table of ['algorithm', 'algorithm_catalog_state']) {
			await db.$executeRawUnsafe(
				`CREATE TABLE "${table}" (LIKE public."${table}" INCLUDING ALL)`,
			);
		}
	}, 30000);
	afterAll(async () => {
		await db?.$disconnect();
		if (setupDb) {
			await setupDb.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
			await setupDb.$disconnect();
		}
	});

	test('imports 740 rows atomically, then reimports without changing timestamps or revision', async () => {
		const preview = await previewCatalogImport(db, csv);
		expect(preview.errors).toEqual([]);
		expect(preview.created).toBe(740);
		await expect(importCatalog(db, csv, preview.fingerprint)).resolves.toMatchObject({
			created: 740,
			total: 740,
		});
		expect(await db.algorithm.count({where: {active: true}})).toBe(740);
		const before = await db.algorithm.findMany({orderBy: {id: 'asc'}});
		const state = await db.algorithmCatalogState.findUniqueOrThrow({where: {id: CATALOG_ID}});
		expect(state.initialized_at).not.toBeNull();
		const repeat = await previewCatalogImport(db, csv);
		await expect(importCatalog(db, csv, repeat.fingerprint)).resolves.toMatchObject({
			created: 0,
			updated: 0,
			unchanged: 740,
		});
		expect(await db.algorithm.findMany({orderBy: {id: 'asc'}})).toEqual(before);
		expect(await db.algorithmCatalogState.findUnique({where: {id: CATALOG_ID}})).toEqual(state);
	}, 120000);

	test('rejects stale previews and merges without removing absent rows', async () => {
		const upload = 'id,name,event_type,algo_type\nnew_case,New,333,OLL';
		const stale = await previewCatalogImport(db, upload);
		const state = await db.algorithmCatalogState.findUniqueOrThrow({where: {id: CATALOG_ID}});
		const algorithm = await db.algorithm.findFirstOrThrow();
		await saveCatalogAlgorithm(db, {
			algorithm: {...algorithm, active: false},
			revision: state.revision,
			creating: false,
		});
		await expect(importCatalog(db, upload, stale.fingerprint)).rejects.toMatchObject({
			code: 'CONFLICT',
		});
		const fresh = await previewCatalogImport(db, upload);
		await importCatalog(db, upload, fresh.fingerprint);
		expect(await db.algorithm.count()).toBe(741);
		expect(await db.algorithm.findUnique({where: {id: algorithm.id}})).toMatchObject({
			active: false,
		});
	});

	test('database failure rolls back every row and catalog revision', async () => {
		const before = await db.algorithmCatalogState.findUnique({where: {id: CATALOG_ID}});
		const upload =
			'id,name,event_type,algo_type\nrollback_ok,Okay,333,OLL\nrollback_fail,Fail,333,OLL';
		await db.$executeRawUnsafe(
			`ALTER TABLE "${schema}".algorithm ADD CONSTRAINT test_reject CHECK (id <> 'rollback_fail')`,
		);
		const preview = await previewCatalogImport(db, upload);
		await expect(importCatalog(db, upload, preview.fingerprint)).rejects.toThrow();
		expect(await db.algorithm.count({where: {id: {startsWith: 'rollback_'}}})).toBe(0);
		expect(await db.algorithmCatalogState.findUnique({where: {id: CATALOG_ID}})).toEqual(before);
	});

	test('invalid uploads cannot change the catalog', async () => {
		const before = await db.algorithm.count();
		const bad = 'id,name,event_type,algo_type\nbad,Bad,nope,OLL';
		const preview = await previewCatalogImport(db, bad);
		await expect(importCatalog(db, bad, preview.fingerprint)).rejects.toMatchObject({
			code: 'BAD_REQUEST',
		});
		expect(await db.algorithm.count()).toBe(before);
	});
});
