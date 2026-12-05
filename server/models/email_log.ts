import {getPrisma} from '@/server/database';
import {generateUUID} from '@/shared/code';
import {EmailableUser} from '@/types/user';

export async function createEmailLog(
	user: EmailableUser,
	subject: string,
	template: string,
	vars: {[key: string]: string}
) {
	return getPrisma().emailLog.create({
		data: {
			id: generateUUID(),
			user_id: user.id,
			email: user.email,
			subject,
			template,
			vars: JSON.stringify(vars || {}),
		},
	});
}
