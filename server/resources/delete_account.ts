import type {Integration, Prisma} from '@/generated/prisma/client';
import {MetricLogType} from '@/server/@types/enums';
import {getPrisma} from '@/server/database';
import {revokeDeletedIntegration} from '@/server/integrations/oauth';
import {disconnectUserSockets} from '@/server/match/init';
import {logger} from '@/server/services/logger';
import {processUploadCleanup, queueAccountUploads} from '@/server/services/upload_cleanup';

export async function deleteAccountData(tx: Prisma.TransactionClient, userId: string) {
	await tx.$queryRaw`SELECT id FROM user_account WHERE id = ${userId} FOR UPDATE`;
	const grants = await tx.$queryRaw<
		Pick<Integration, 'id' | 'service_name' | 'auth_token' | 'refresh_token'>[]
	>`
		DELETE FROM integration WHERE user_id = ${userId}
		RETURNING id, service_name, auth_token, refresh_token
	`;
	await queueAccountUploads(tx, userId);
	await tx.userAccount.delete({where: {id: userId}, select: {id: true}});
	await tx.metricLog.create({data: {metric_type: MetricLogType.DELETE_USER_ACCOUNT}});
	return grants;
}

export async function deleteUserAccount(userId: string) {
	const grants = await getPrisma().$transaction(
		(tx) => deleteAccountData(tx, userId),
		{timeout: 60_000},
	);

	for (const grant of grants) void revokeDeletedIntegration(grant);
	void processUploadCleanup();
	try {
		disconnectUserSockets(userId);
	} catch {
		logger.error('Could not disconnect all sockets after account deletion');
	}
}
