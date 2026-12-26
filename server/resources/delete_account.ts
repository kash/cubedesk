import type {Integration, Prisma} from '@/generated/prisma/client';
import {MetricLogType} from '@/server/@types/enums';
import {getPrisma} from '@/server/database';
import {revokeDeletedIntegration} from '@/server/integrations/oauth';
import {
	prepareMatchDeletion,
	pruneEmptyMatches,
	publishMatchDeletion,
} from '@/server/match/account-deletion';
import {disconnectUserSockets} from '@/server/match/init';
import {
	finishPublicDeletion,
	preparePublicDeletion,
	publishPublicDeletion,
} from '@/server/resources/public_deletion';
import {logger} from '@/server/services/logger';
import {processUploadCleanup, queueAccountUploads} from '@/server/services/upload_cleanup';

export async function deleteAccountData(tx: Prisma.TransactionClient, userId: string) {
	await tx.$queryRaw`SELECT id FROM user_account WHERE id = ${userId} FOR UPDATE`;
	const matches = await prepareMatchDeletion(tx, userId);
	const totals = await preparePublicDeletion(tx, userId);
	const grants = await tx.$queryRaw<
		Pick<Integration, 'id' | 'service_name' | 'auth_token' | 'refresh_token'>[]
	>`
		DELETE FROM integration WHERE user_id = ${userId}
		RETURNING id, service_name, auth_token, refresh_token
	`;
	await queueAccountUploads(tx, userId);
	await tx.userAccount.delete({where: {id: userId}, select: {id: true}});
	await pruneEmptyMatches(tx, matches);
	await tx.metricLog.create({data: {metric_type: MetricLogType.DELETE_USER_ACCOUNT}});
	await finishPublicDeletion(tx, totals);
	return {grants, matches};
}

export async function deleteUserAccount(userId: string) {
	const {grants, matches} = await getPrisma().$transaction(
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
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		await Promise.race([
			Promise.all([publishMatchDeletion(matches), publishPublicDeletion()]),
			new Promise<never>((_, reject) => {
				timer = setTimeout(() => reject(new Error('Deletion update timed out')), 2000);
			}),
		]);
	} catch {
		logger.error('Could not publish all account deletion changes');
	} finally {
		clearTimeout(timer);
	}
}
