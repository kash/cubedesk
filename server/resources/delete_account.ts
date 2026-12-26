import {MetricLogType} from '@/server/@types/enums';
import {getPrisma} from '@/server/database';
import {disconnectUserSockets} from '@/server/match/init';
import {logger} from '@/server/services/logger';
import {processUploadCleanup, queueAccountUploads} from '@/server/services/upload_cleanup';

export async function deleteUserAccount(userId: string) {
	await getPrisma().$transaction(
		async (tx) => {
			await tx.$queryRaw`SELECT id FROM user_account WHERE id = ${userId} FOR UPDATE`;
			await queueAccountUploads(tx, userId);
			await tx.userAccount.delete({where: {id: userId}, select: {id: true}});
			await tx.metricLog.create({data: {metric_type: MetricLogType.DELETE_USER_ACCOUNT}});
		},
		{timeout: 60_000},
	);

	void processUploadCleanup();
	try {
		disconnectUserSockets(userId);
	} catch {
		logger.error('Could not disconnect all sockets after account deletion');
	}
}
