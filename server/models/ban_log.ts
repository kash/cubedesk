import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {refundElo, sendRefundEmails} from '@/server/models/elo_log';
import {resolveReportsOfUserId} from '@/server/models/report';
import {deleteAllPublishedSolves} from '@/server/models/top_solve';
import {BanUserInput} from '@/types/ban-log';
import {EmailableUser} from '@/types/user';
import {TRPCError} from '@trpc/server';
import dayjs from 'dayjs';

export async function deactivateAllBanLogs(userId: string): Promise<Prisma.BatchPayload> {
	return getPrisma().banLog.updateMany({
		where: {
			banned_user_id: userId,
		},
		data: {
			active: false,
		},
	});
}

export async function banUser(adminId: string, user: EmailableUser, input: BanUserInput) {
	const forever = input.minutes <= 0;
	const banned_until = forever ? null : dayjs().add(input.minutes, 'm').toDate();
	const {ban, notifications} = await getPrisma().$transaction(async (tx) => {
		const {count} = await tx.userAccount.updateMany({
			where: {
				id: user.id,
				banned_forever: false,
				banned_until: null,
				bans: {none: {active: true}},
			},
			data: {banned_forever: forever, banned_until},
		});
		if (!count) {
			throw new TRPCError({code: 'FORBIDDEN', message: 'This user is already banned'});
		}

		const notifications = await refundElo(tx, user, input.refundMatchIds);
		if (input.delete_published_solves) await deleteAllPublishedSolves(tx, user.id);
		await resolveReportsOfUserId(tx, user.id);
		const ban = await tx.banLog.create({
			data: {
				created_by_id: adminId,
				banned_user_id: user.id,
				reason: input.reason,
				minutes: forever ? -1 : input.minutes,
				forever,
				banned_until,
				refunded_match_ids: input.refundMatchIds,
			},
			select: {id: true, refunded_match_ids: true},
		});
		return {ban, notifications};
	});

	await sendRefundEmails(notifications);
	return ban;
}
