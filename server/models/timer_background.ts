import {getPrisma} from '@/server/database';
import {queueUploads, storeUpload} from '@/server/services/upload_cleanup';
import {PreparedImage} from '@/server/util/image';

export function getTimerBackground(user: {id: string}) {
	return getPrisma().timerBackground.findUnique({where: {user_id: user.id}});
}

export function deleteTimerBackground(background: {id: string}) {
	return getPrisma().$transaction(async (tx) => {
		const removed = await tx.timerBackground.delete({where: {id: background.id}});
		await queueUploads(tx, [removed.storage_path]);
		return removed;
	});
}

export function uploadTimerBackgroundWithFile(userId: string, image: PreparedImage) {
	return storeUpload('timer_backgrounds', image, (tx, path) =>
		tx.timerBackground.create({data: {storage_path: path, user_id: userId}}),
	);
}
