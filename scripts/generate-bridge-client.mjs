import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import process from 'node:process';

const migration = readFileSync(
	'prisma/migrations/20261231160000_algorithm_bridge/migration.sql',
	'utf8',
);
const mappings = [...migration.matchAll(/CREATE VIEW "(bridge_\w+)" AS SELECT \* FROM "(\w+)";/g)];
if (mappings.length !== 9) throw new Error('Incomplete algorithm bridge');

let schema = readFileSync('prisma/schema.prisma', 'utf8');
for (const [, view, table] of mappings) {
	const marker = `@@map("${table}")`;
	if (schema.split(marker).length !== 2) throw new Error(`Expected one mapping for ${table}`);
	schema = schema.replace(marker, `@@map("${view}")`);
}

mkdirSync('generated', {recursive: true});
writeFileSync('generated/bridge.prisma', schema);
execFileSync('pnpm', ['exec', 'prisma', 'generate', '--schema=generated/bridge.prisma'], {
	stdio: 'inherit',
	env: {...process.env, DATABASE_URL: process.env.DATABASE_URL || 'postgresql://placeholder'},
});
