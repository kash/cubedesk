import {readFileSync} from 'node:fs';
import path from 'node:path';

interface ManifestChunk {
	file: string;
	css?: string[];
	imports?: string[];
	dynamicImports?: string[];
	assets?: string[];
	isEntry?: boolean;
}

type Manifest = Record<string, ManifestChunk>;

export const CLIENT_MANIFEST_FILE = 'client-manifest.json';

const ENTRY_SOURCE = 'client/components/App.tsx';
const COMBINED_CSS_KEY = 'style.css';
const SOURCE_EXTENSIONS = ['.tsx', '.ts', '/index.tsx', '/index.ts'];

let manifest: Manifest | null | undefined;

function getManifest(): Manifest | null {
	if (manifest === undefined) {
		try {
			manifest = JSON.parse(readFileSync(path.join(__dirname, CLIENT_MANIFEST_FILE), 'utf8'));
		} catch {
			manifest = null;
		}
	}

	return manifest ?? null;
}

export function hasClientManifest(): boolean {
	return getManifest() !== null;
}

function getChunkKey(source: string, chunks: Manifest): string | null {
	if (chunks[source]) {
		return source;
	}

	for (const extension of SOURCE_EXTENSIONS) {
		if (chunks[source + extension]) {
			return source + extension;
		}
	}

	return null;
}

function collectImports(chunks: Manifest, key: string, visited: Set<string>, offline: boolean) {
	if (visited.has(key) || !chunks[key]) {
		return;
	}

	visited.add(key);
	for (const imported of chunks[key].imports || []) {
		collectImports(chunks, imported, visited, offline);
	}
	if (offline && key !== ENTRY_SOURCE) {
		for (const imported of chunks[key].dynamicImports ?? []) {
			collectImports(chunks, imported, visited, offline);
		}
	}
}

export interface ClientEntryAssets {
	jsFile: string;
	cssFiles: string[];
}

export function getClientEntryAssets(source = ENTRY_SOURCE): ClientEntryAssets | null {
	const chunks = getManifest();
	const entry = chunks?.[source];
	if (!entry) {
		return null;
	}

	const combinedCss = chunks[COMBINED_CSS_KEY]?.file;
	return {
		jsFile: entry.file,
		cssFiles: [...(entry.css || []), ...(combinedCss ? [combinedCss] : [])],
	};
}

export function getClientFiles(pageSources: string[], mode: 'preload' | 'offline'): string[] {
	const chunks = getManifest();
	const entry = getClientEntryAssets();
	if (!chunks || !entry) return [];

	const keys = new Set<string>();
	for (const source of [ENTRY_SOURCE, ...pageSources]) {
		const key = getChunkKey(source, chunks);
		if (key) collectImports(chunks, key, keys, mode === 'offline');
	}

	if (mode === 'preload') {
		keys.delete(ENTRY_SOURCE);
		return Array.from(keys, (key) => chunks[key].file);
	}

	const files = new Set(entry.cssFiles);
	for (const key of keys) {
		files.add(chunks[key].file);
		for (const asset of chunks[key].assets ?? []) files.add(asset);
	}
	return Array.from(files);
}
