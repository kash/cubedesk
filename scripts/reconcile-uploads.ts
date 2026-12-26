import {getPrisma} from '@/server/database';
import {listObjects} from '@/server/services/storage';
import {isUploadPath, queueUploads, unreferencedUploads} from '@/server/services/upload_cleanup';

async function reconcile() {
	if (process.env.ENV !== 'production' || !process.env.DATABASE_URL)
		throw new Error('Run in the application environment');
	const db = getPrisma();
	try {
		const queue = process.argv.includes('--queue');
		const cutoff = Date.now() - 24 * 60 * 60 * 1000;
		let candidates = 0;
		let checked = 0;
		const pending: string[] = [];
		async function checkBatch() {
			if (!pending.length) return;
			const paths = await unreferencedUploads(pending);
			candidates += paths.length;
			if (queue) await db.$transaction((tx) => queueUploads(tx, paths));
			pending.length = 0;
		}

		for (const prefix of ['images/', 'timer_backgrounds/']) {
			for await (const {key, modified} of listObjects(prefix)) {
				if (!modified || modified.getTime() >= cutoff || !isUploadPath(key)) continue;
				if (!/\/(?:[A-Z0-9]{10}|[a-f0-9-]{36})\.(?:jpe?g|png|gif)$/.test(key)) continue;
				checked++;
				pending.push(key);
				if (pending.length === 500) await checkBatch();
			}
		}
		await checkBatch();
		console.log({checked, candidates, queue});
	} finally {
		await db.$disconnect();
	}
}

reconcile().catch(() => {
	console.error('Upload reconciliation failed');
	process.exitCode = 1;
});
