import {createHash} from 'node:crypto';

export function practiceWorker(files: string[], shell: string, paths: string[]) {
	const version = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 16);
	return `
const prefix = 'cubedesk-practice-';
const name = prefix + '${version}';
const assets = new Set(${JSON.stringify(files)}.map(file => new URL(file, self.location).href));
const paths = ${JSON.stringify([...paths, '/home', '/timer', '/demo'])};
const resources = new URL(${JSON.stringify(process.env.RESOURCES_BASE_URI || '/public')} + '/', self.location);
const images = ['white', 'black'].flatMap(color => [
	'branding/cubedesk-lockup-' + color + '.svg',
	'branding/cubedesk-logomark-' + color + '.svg',
	...['github', 'reddit'].map(site => 'logos/' + site + '_logo_' + color + '.svg'),
].map(file => new URL('images/' + file, resources).href));

images.push(new URL('images/logos/discord_logo.svg', resources).href);
images.push(new URL('images/community/default_avatar.png', resources).href);

self.addEventListener('install', event => {
	event.waitUntil(caches.open(name).then(cache => Promise.all([
		cache.addAll([...assets]),
		...images.map(image => cache.add(image).catch(() => undefined)),
	])));
});

self.addEventListener('activate', event => {
	event.waitUntil(caches.keys().then(keys => Promise.all(
		keys.filter(key => key.startsWith(prefix) && key !== name).map(key => caches.delete(key))
	)));
});

self.addEventListener('fetch', event => {
	const {request} = event;
	if (request.method !== 'GET') return;
	if (assets.has(request.url) || images.includes(request.url)) {
		event.respondWith(caches.match(request, {cacheName: name}).then(hit => hit || fetch(request)));
		return;
	}
	const url = new URL(request.url);
	if (request.mode !== 'navigate' || url.origin !== self.location.origin || !paths.includes(url.pathname)) return;
	event.respondWith(fetch(request).catch(() => new Response(${JSON.stringify(shell)}, {
		headers: {'Content-Type': 'text/html; charset=utf-8'}
	})));
});
`;
}
