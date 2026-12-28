import {sentryVitePlugin} from '@sentry/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {defineConfig, type Plugin} from 'vite';

function withTrailingSlash(value: string) {
	return value.endsWith('/') ? value : `${value}/`;
}

function legacyCssLayerPlugin(): Plugin {
	return {
		name: 'cubedesk-legacy-css-layer',
		enforce: 'pre',
		transform(source, id) {
			const file = id.split('?')[0];
			const isClientCss =
				file.endsWith('.css') && file.includes(`${path.sep}client${path.sep}`);
			const isTailwindEntry = file.endsWith(
				`${path.sep}client${path.sep}styles${path.sep}index.css`,
			);

			if (!isClientCss || isTailwindEntry) {
				return null;
			}

			return {
				code: `@layer theme, base, components, utilities;\n@layer components {\n${source}\n}`,
				map: null,
			};
		},
	};
}

const distBase = process.env.DIST_BASE_URI || '/dist';
const resourceBase = process.env.RESOURCES_BASE_URI || '/public';
const baseUri = process.env.BASE_URI || '';
const rootDir = path.dirname(fileURLToPath(import.meta.url));

const VENDOR_CHUNKS: {name: string; test: RegExp}[] = [
	{name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/},
	{
		name: 'sentry',
		test: /[\\/](node_modules[\\/]@sentry(-internal)?[\\/]|client[\\/]util[\\/]sentry_sdk\.ts$)/,
	},
	{name: 'trpc', test: /[\\/]node_modules[\\/](@trpc|@tanstack)[\\/]/},
	{name: 'dexie', test: /[\\/]node_modules[\\/]dexie[\\/]/},
	{
		name: 'socketio',
		test: /[\\/]node_modules[\\/](socket\.io-client|socket\.io-parser|engine\.io-client|engine\.io-parser)[\\/]/,
	},
];

export default defineConfig(({command, isSsrBuild}) => {
	const env = process.env.ENV || (command === 'build' ? 'production' : 'development');
	const outDir = isSsrBuild ? 'build/server' : 'dist';

	return {
		appType: 'custom',
		server: {watch: {ignored: [path.resolve(rootDir, 'ios/**')]}},
		base: command === 'serve' ? '/' : withTrailingSlash(distBase),
		build: {
			copyPublicDir: false,
			cssCodeSplit: false,
			emptyOutDir: true,
			manifest: !isSsrBuild,
			outDir,
			...(isSsrBuild ? {target: 'node24', minify: false} : {}),
			rolldownOptions: {
				input: isSsrBuild
					? {
							app: path.resolve(rootDir, 'server/app.ts'),
							'demo-scramble': path.resolve(
								rootDir,
								'server/services/demo-scramble.worker.ts',
							),
						}
					: ['client/components/App.tsx', 'client/overlay.ts'].map((source) =>
							path.resolve(rootDir, source),
						),
				// Optional native modules that aren't installed. Bundled, Vite swaps them for empty stubs, so the
				// try/require in ws and pg stops throwing and their pure-JS fallbacks are skipped.
				...(isSsrBuild
					? {external: ['bufferutil', 'utf-8-validate', 'pg-native', 'zlib-sync']}
					: {}),
				output: isSsrBuild
					? {
							format: 'cjs',
							codeSplitting: {
								groups: [
									{
										name: 'cube333',
										test: /[\\/]scramble[\\/](puzzles[\\/]cube333|random)/,
									},
								],
							},
							entryFileNames: '[name].cjs',
							chunkFileNames: '[name]-[hash].cjs',
						}
					: {
							assetFileNames: 'assets/[name]-[hash][extname]',
							chunkFileNames: 'assets/[name]-[hash].js',
							entryFileNames: 'assets/[name]-[hash].js',
							codeSplitting: {groups: VENDOR_CHUNKS},
						},
			},
			sourcemap: 'hidden',
		},
		define: isSsrBuild
			? {}
			: {
					'process.env.BASE_URI': JSON.stringify(baseUri),
					'process.env.DIST_BASE_URI': JSON.stringify(withTrailingSlash(distBase)),
					'process.env.ENV': JSON.stringify(env),
					'process.env.RELEASE_NAME': JSON.stringify(process.env.RELEASE_NAME || '1.0'),
					'process.env.RESOURCES_BASE_URI': JSON.stringify(resourceBase),
				},
		plugins: [
			{
				name: 'cubedesk-third-party-notices',
				apply: 'build',
				generateBundle() {
					for (const [fileName, source] of [
						['scramble-notices.txt', 'client/util/scramble/NOTICE.txt'],
						['smart-cube-notices.txt', 'public/smart-cube-notices.txt'],
					]) {
						this.emitFile({
							type: 'asset',
							fileName,
							source: readFileSync(path.resolve(rootDir, source)),
						});
					}
				},
			},
			legacyCssLayerPlugin(),
			react(),
			tailwindcss(),
			isSsrBuild && {
				name: 'cubedesk-server-resources',
				generateBundle() {
					this.emitFile({
						type: 'asset',
						fileName: 'resources/not_found.html',
						source: readFileSync(
							path.resolve(rootDir, 'server/resources/not_found.html'),
						),
					});
				},
			},
			command === 'build' &&
				Boolean(process.env.SENTRY_AUTH_TOKEN) &&
				sentryVitePlugin({
					org: 'cubedesk',
					project: isSsrBuild ? 'backend' : 'frontend',
					authToken: process.env.SENTRY_AUTH_TOKEN,
					release: {
						name: process.env.RELEASE_NAME,
						// CI checks out with fetch-depth 1, so there's no history to associate.
						setCommits: false,
					},
					sourcemaps: {assets: `${outDir}/**/*`},
					errorHandler(error) {
						throw error;
					},
					telemetry: false,
				}),
		],
		// Bundle every dependency into the server build so the runtime image needs no node_modules
		...(isSsrBuild
			? {
					ssr: {
						noExternal: true,
						// vite is only imported by the dev middleware
						external: ['vite'],
					},
				}
			: {}),
		resolve: {
			alias: [
				{find: '@/generated', replacement: path.resolve(rootDir, 'generated')},
				{find: '@/types', replacement: path.resolve(rootDir, 'types')},
				{find: '@/server', replacement: path.resolve(rootDir, 'server')},
				{find: '@/client/shared', replacement: path.resolve(rootDir, 'client/shared')},
				{find: '@/shared', replacement: path.resolve(rootDir, 'shared')},
				{find: '@', replacement: path.resolve(rootDir, 'client')},
				{find: 'client', replacement: path.resolve(rootDir, 'client')},
				{find: 'generated', replacement: path.resolve(rootDir, 'generated')},
				{find: 'shared', replacement: path.resolve(rootDir, 'shared')},
				{find: 'types', replacement: path.resolve(rootDir, 'types')},
			],
		},
	};
});
