import type {PreparedImage} from '@/server/util/image';
import {getPrisma} from '@/server/database';
import {deleteObject, IMMUTABLE_CACHE_CONTROL, uploadObject} from '@/server/services/storage';
import {generateRandomCode, generateUUID} from '@/shared/code';

export function getTimerBackground(user) {
	return getPrisma().timerBackground.findUnique({
		where: {
			user_id: user.id,
		},
	});
}

export async function deleteTimerBackground(background) {
	await deleteObject(background.storage_path);

	return getPrisma().timerBackground.delete({
		where: {
			id: background.id,
		},
	});
}

export async function uploadTimerBackgroundWithFile(userId: string, image: PreparedImage) {
	const path = `timer_backgrounds/${generateRandomCode(10)}.${image.extension}`;

	await uploadObject(image.buffer, path, {
		ContentType: image.mime,
		CacheControl: IMMUTABLE_CACHE_CONTROL,
	});

	return getPrisma().timerBackground.create({
		data: {
			id: generateUUID(),
			storage_path: path,
			user_id: userId,
		},
	});
}
