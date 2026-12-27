import type {NumericTables} from './puzzles/cube333/tables';
import {prepareSearch} from './puzzles/cube333/search';
import {edgeDistances} from './puzzles/cube444/edges';

const TABLES = {
	'333': {
		bytes: 5797425,
		hash: '818456dd2be2313cef9c4abad13605a4b848a32471f0a9c1b02a43393c1b1589',
	},
	'444': {
		bytes: 15503040,
		hash: 'b98df77aa89a97c77975597506ccbdd13a673c12551bdaf5c4ad30df3eeab61c',
	},
};

type Puzzle = keyof typeof TABLES;
const initialized = new Set<Puzzle>();
const STORE = 'tables';
const READ_TIMEOUT = 200;

function openDatabase() {
	return new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open('cubedesk.scrambleTables', 1);
		request.onupgradeneeded = () => request.result.createObjectStore(STORE);
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
		request.onblocked = () => reject(new Error('Scramble cache blocked'));
	});
}

async function read(puzzle: Puzzle) {
	const db = await openDatabase();
	try {
		const bytes = await new Promise<unknown>((resolve, reject) => {
			const request = db.transaction(STORE).objectStore(STORE).get(puzzle);
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
		const expected = TABLES[puzzle];
		if (!(bytes instanceof ArrayBuffer) || bytes.byteLength !== expected.bytes) return;
		const digest = await crypto.subtle.digest('SHA-256', bytes);
		const hash = Array.from(new Uint8Array(digest), (b) =>
			b.toString(16).padStart(2, '0'),
		).join('');
		if (hash === expected.hash) return bytes;
	} finally {
		db.close();
	}
}

async function write(puzzle: Puzzle, bytes: ArrayBuffer) {
	const db = await openDatabase();
	try {
		db.transaction(STORE, 'readwrite').objectStore(STORE).put(bytes, puzzle);
	} finally {
		db.close();
	}
}

function encode(data: NumericTables) {
	const bytes = new Uint8Array(TABLES['333'].bytes);
	let offset = 0;
	const {twist, flip, corners, edges, middle, twistDepth, flipDepth, cornerDepth, edgeDepth} =
		data;
	for (const table of [
		twist,
		flip,
		corners,
		edges,
		middle,
		twistDepth,
		flipDepth,
		cornerDepth,
		edgeDepth,
	]) {
		bytes.set(new Uint8Array(table.buffer), offset);
		offset += table.byteLength;
	}
	return bytes.buffer;
}

function decode(buffer: ArrayBuffer): NumericTables {
	let offset = 0;
	function moves(length: number) {
		const table = new Uint16Array(buffer, offset, length);
		offset += table.byteLength;
		return table;
	}
	function depths(length: number) {
		const table = new Uint8Array(buffer, offset, length);
		offset += table.byteLength;
		return table;
	}
	return {
		twist: moves(2187 * 18),
		flip: moves(2048 * 18),
		corners: moves(40320 * 10),
		edges: moves(40320 * 10),
		middle: moves(24 * 10),
		twistDepth: depths(2187 * 495),
		flipDepth: depths(2048 * 495),
		cornerDepth: depths(40320 * 24),
		edgeDepth: depths(40320 * 24),
	};
}

function load(puzzle: Puzzle) {
	return Promise.race([
		read(puzzle).catch(() => undefined),
		new Promise<undefined>((resolve) => setTimeout(resolve, READ_TIMEOUT)),
	]);
}

function initialize(puzzle: Puzzle, bytes?: ArrayBuffer) {
	if (puzzle === '333') {
		const tables = prepareSearch(bytes && decode(bytes));
		if (!bytes) return () => write(puzzle, encode(tables));
	} else {
		const {table} = edgeDistances(bytes && new Uint8Array(bytes));
		if (!bytes) return () => write(puzzle, table.buffer);
	}
}

export async function prepareTables(type: string) {
	const puzzles: Puzzle[] = [];
	if (type === '444' || type === '333' || type === '333bl') puzzles.push('333');
	if (type === '444') puzzles.push('444');
	const missing = puzzles.filter((puzzle) => !initialized.has(puzzle));
	if (!missing.length) return;
	const cached = await Promise.all(missing.map(load));
	const saves = missing.map((puzzle, i) => {
		const save = initialize(puzzle, cached[i]);
		initialized.add(puzzle);
		return save;
	});
	return () => {
		for (const save of saves) void save?.().catch(() => {});
	};
}
