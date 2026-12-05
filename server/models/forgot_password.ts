import type {ForgotPassword, UserAccount} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {generateRandomCode, generateUUID} from '@/shared/code';

export function getForgotPassword(user: UserAccount) {
	return getPrisma().forgotPassword.findMany({
		where: {
			user_id: user.id,
		},
		orderBy: {
			created_at: 'desc',
		},
		take: 1,
	});
}

export function createForgotPassword(user: UserAccount) {
	return getPrisma().forgotPassword.create({
		data: {
			id: generateUUID(),
			user_id: user.id,
			code: generateRandomCode(6),
		},
	});
}

export function claimForgotPassword(forgotPassword: ForgotPassword) {
	return getPrisma().forgotPassword.update({
		where: {
			id: forgotPassword.id,
		},
		data: {
			claimed: true,
		},
	});
}
