import {NotificationType} from '@/server/@types/enums';
import {getPrisma} from '@/server/database';
import {reportError} from '@/server/services/errors';
import {sendEmailWithTemplate} from '@/server/services/ses';
import {EmailableUser} from '@/types/user';
import {TRPCError} from '@trpc/server';

const subject = 'A warning about your CubeDesk account';
const deliverySelect = {id: true, email_status: true} as const;

function communityRulesUrl() {
	return `${process.env.BASE_URI}/terms#community-rules`;
}

async function sendWarningEmail(id: string, user: EmailableUser, reason: string) {
	let sent = false;
	try {
		await sendEmailWithTemplate(user, subject, 'account_warning', {
			reason,
			rulesUrl: communityRulesUrl(),
		});
		sent = true;
	} catch (error) {
		reportError('Could not send account warning email', error, {warningId: id});
	}

	return getPrisma().warningLog.update({
		where: {id},
		data: {email_status: sent ? 'SENT' : 'FAILED'},
		select: deliverySelect,
	});
}

export async function createWarning(
	user: EmailableUser,
	adminId: string,
	id: string,
	reason: string,
) {
	const existing = await getPrisma().$transaction(async (tx) => {
		const data = {id, user_id: user.id, created_by_id: adminId, reason};
		const created = await tx.warningLog.createMany({data, skipDuplicates: true});
		if (!created.count) {
			const warning = await tx.warningLog.findUnique({where: data, select: deliverySelect});
			if (!warning) {
				throw new TRPCError({
					code: 'CONFLICT',
					message: 'This warning ID is already in use.',
				});
			}
			return warning;
		}

		await tx.notification.create({
			data: {
				user_id: user.id,
				notification_type: NotificationType.ACCOUNT_WARNING,
				notification_category_name: 'Account warning',
				subject,
				message: `You’ve received a warning from the CubeDesk team.\n\n${reason}`,
				in_app_message: reason,
				icon: 'warning',
				link: communityRulesUrl(),
				link_text: 'Review the community rules →',
			},
		});
		return null;
	});

	return existing ?? sendWarningEmail(id, user, reason);
}

export async function retryWarningEmail(id: string) {
	const [warning] = await getPrisma().warningLog.updateManyAndReturn({
		where: {id, email_status: 'FAILED'},
		data: {email_status: 'PENDING'},
		select: {
			reason: true,
			user: {select: {id: true, email: true, username: true}},
		},
	});
	if (!warning) {
		throw new TRPCError({
			code: 'CONFLICT',
			message: 'Only failed warning emails can be retried.',
		});
	}

	return sendWarningEmail(id, warning.user, warning.reason);
}
