import {getPrisma} from '@/server/database';
import {queueUploads, storeUpload} from '@/server/services/upload_cleanup';
import {PreparedImage} from '@/server/util/image';

export async function deleteImage(image: {id: string}) {
	return getPrisma().$transaction(async (tx) => {
		const removed = await tx.image.findUnique({where: {id: image.id}});
		if (!removed) return;
		await tx.image.deleteMany({where: {id: image.id}});
		await queueUploads(tx, [removed.storage_path]);
	});
}

export function uploadImageWithFile(userId: string, image: PreparedImage) {
	return storeUpload('images', image, (tx, path) =>
		tx.image.create({data: {storage_path: path, user_id: userId}}),
	);
}
