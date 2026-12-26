import {getPrisma} from '@/server/database';

export function createEmailLog(userId: string, template: string) {
	return getPrisma().emailLog.create({
		data: {user_id: userId, template, email: '', subject: '', vars: '{}'},
		select: {id: true},
	});
}
