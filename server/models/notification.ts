import {NotificationType} from '@/server/@types/enums';
import {getPrisma} from '@/server/database';
import {Notification as NotificationSchema} from '@/types/notification';
import {publicUserSelect, UserAccount} from '@/types/user';

// triggering_user must stay a safe select — tRPC has no schema masking, and a
// full include would send that user's password hash to the client
const notificationInclude = {
	triggering_user: {
		select: publicUserSelect,
	},
};

export async function notifyAdminsOfReport(
	reportedUser: Pick<UserAccount, 'id' | 'username'>,
	reporterCount: number,
) {
	const prisma = getPrisma();
	const admins = await prisma.userAccount.findMany({
		where: {admin: true, id: {not: reportedUser.id}},
		select: {id: true},
	});
	if (!admins.length) return;

	const message = `${reportedUser.username || 'A user'} was reported by ${reporterCount} different users`;
	await prisma.notification.createMany({
		data: admins.map(({id}) => ({
			user_id: id,
			triggering_user_id: reportedUser.id,
			notification_type: NotificationType.USER_REPORT,
			notification_category_name: 'Moderation',
			subject: message,
			in_app_message: message,
			message,
			icon: 'flag',
			link: `${process.env.BASE_URI}/admin/reports`,
			link_text: 'Review reports →',
		})),
	});
}

export async function getNotificationById(id: string): Promise<NotificationSchema | null> {
	return await getPrisma().notification.findUnique({
		where: {
			id,
		},
	});
}

export async function getUnreadNotificationCount(user: UserAccount): Promise<number> {
	return await getPrisma().notification.count({
		where: {
			user_id: user.id,
			read_at: null,
		},
	});
}

export function getNotifications(user: UserAccount, offset: number, limit: number) {
	return getPrisma().notification.findMany({
		where: {
			user_id: user.id,
		},
		orderBy: {
			created_at: 'desc',
		},
		skip: offset,
		take: limit,
		include: notificationInclude,
	});
}

export async function readNotification(
	notification: NotificationSchema,
): Promise<NotificationSchema> {
	return await getPrisma().notification.update({
		where: {
			id: notification.id,
		},
		data: {
			read_at: new Date(),
		},
	});
}

export async function readAllNotifications(user: UserAccount): Promise<number> {
	const result = await getPrisma().notification.updateMany({
		where: {
			user_id: user.id,
			read_at: null,
		},
		data: {
			read_at: new Date(),
		},
	});

	return result.count;
}

export async function deleteNotification(notification: NotificationSchema) {
	return getPrisma().notification.delete({
		where: {
			id: notification.id,
		},
	});
}
