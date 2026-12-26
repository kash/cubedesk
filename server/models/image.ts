import type {PreparedImage} from '@/server/util/image';
import {getPrisma} from '@/server/database';
import {logger} from '@/server/services/logger';
import {deleteObject, IMMUTABLE_CACHE_CONTROL, uploadObject} from '@/server/services/storage';
import {generateRandomCode} from '@/shared/code';

export async function deleteImage(image) {
	try {
		await deleteObject(image.storage_path);

		return getPrisma().image.delete({
			where: {
				id: image.id,
			},
		});
	} catch (e) {
		logger.warn('Could not find image to delete.', {
			image,
			error: e,
		});
	}
}

export async function uploadImageWithFile(userId: string, image: PreparedImage) {
	const path = `images/${generateRandomCode(10)}.${image.extension}`;

	await uploadObject(image.buffer, path, {
		ContentType: image.mime,
		CacheControl: IMMUTABLE_CACHE_CONTROL,
	});

	return getPrisma().image.create({
		data: {
			storage_path: path,
			user_id: userId,
		},
	});
}
