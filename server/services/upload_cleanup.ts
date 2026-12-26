import type {Prisma} from '@/generated/prisma/client';
import type {PreparedImage} from '@/server/util/image';
import {getPrisma} from '@/server/database';
import {invalidateCloudFrontCache} from '@/server/services/cloudfront';
import {logger} from '@/server/services/logger';
import {deleteObject, uploadObject} from '@/server/services/storage';
import {randomUUID} from 'node:crypto';

const MINUTE = 60000;

export function isUploadPath(path: string) {
	return /^(images|timer_backgrounds)\/[a-zA-Z0-9_-]+\.(jpe?g|png|webp|gif)$/i.test(path);
}

export async function storeUpload<T>(
	folder: 'images' | 'timer_backgrounds',
	image: PreparedImage,
	save: (tx: Prisma.TransactionClient, path: string) => Promise<T>,
) {
	const db = getPrisma();
	const path = `${folder}/${randomUUID()}.${image.extension}`;
	await db.uploadCleanup.create({
		data: {storage_path: path, next_attempt: new Date(Date.now() + 60 * MINUTE)},
	});
	await uploadObject(image.buffer, path, {
		ContentType: image.mime,
		CacheControl: 'public, max-age=300',
	});
	return db.$transaction(async (tx) => {
		const saved = await save(tx, path);
		await tx.uploadCleanup.delete({where: {storage_path: path, attempts: 0}});
		return saved;
	});
}

export async function queueUploads(tx: Prisma.TransactionClient, paths: (string | null)[]) {
	const data = paths.flatMap((path) => {
		if (!path) return [];
		const key = path.replace(/^\//, '');
		if (isUploadPath(key)) return [{storage_path: key}];
		logger.warn('Skipped an unrecognized upload path');
		return [];
	});
	if (!data.length) return;
	await tx.uploadCleanup.createMany({data, skipDuplicates: true});
	await tx.uploadCleanup.updateMany({
		where: {storage_path: {in: data.map((row) => row.storage_path)}, attempts: {gt: 0}},
		data: {next_attempt: new Date(), attempts: 0},
	});
}

export async function queueAccountUploads(tx: Prisma.TransactionClient, userId: string) {
	const query = {where: {user_id: userId}, select: {storage_path: true}};
	const images = await tx.image.findMany(query);
	const backgrounds = await tx.timerBackground.findMany(query);
	await queueUploads(
		tx,
		[...images, ...backgrounds].map((item) => item.storage_path),
	);
}

export async function unreferencedUploads(paths: string[]) {
	const db = getPrisma();
	const query = {
		where: {storage_path: {in: paths.flatMap((path) => [path, '/' + path])}},
		select: {storage_path: true},
	};
	const images = await db.image.findMany(query);
	const backgrounds = await db.timerBackground.findMany(query);
	const live = new Set(
		[...images, ...backgrounds].map((row) => row.storage_path?.replace(/^\//, '')),
	);
	return paths.filter((path) => isUploadPath(path) && !live.has(path));
}

export async function processUploadCleanup() {
	if (process.env.ENV !== 'production') return;
	try {
		const jobs = getPrisma().uploadCleanup;
		const due = {next_attempt: {lte: new Date()}};
		const pending = await jobs.findMany({
			where: due,
			orderBy: {next_attempt: 'asc'},
			take: 50,
		});
		if (!pending.length) return;
		const lease = new Date(Date.now() + 5 * MINUTE);
		const claimed = await jobs.updateManyAndReturn({
			where: {...due, storage_path: {in: pending.map((row) => row.storage_path)}},
			data: {next_attempt: lease, attempts: {increment: 1}},
		});
		const keys = claimed.map((row) => row.storage_path);
		const removable = await unreferencedUploads(keys);
		const retained = keys.filter((key) => !removable.includes(key));
		const deleted: string[] = [];
		for (const key of removable) {
			try {
				await deleteObject(key);
				deleted.push(key);
			} catch {
				logger.warn('Could not remove an upload, will retry');
			}
		}
		if (deleted.length) {
			await invalidateCloudFrontCache(deleted.map((key) => '/' + key));
		}
		await jobs.deleteMany({
			where: {storage_path: {in: [...retained, ...deleted]}, next_attempt: lease},
		});
	} catch {
		logger.error('Upload cleanup incomplete, will retry');
	}
}
