import {getPrisma} from '@/server/database';
import {generateUUID} from '@/shared/code';
import {IntegrationType} from '@/shared/integration';
import {Integration} from '@/types/integration';
import {UserAccount} from '@/types/user';

export function createIntegration(
	user: Pick<UserAccount, 'id'>,
	serviceName,
	authToken,
	refreshToken,
	authExpiresAt,
) {
	return getPrisma().integration.create({
		data: {
			id: generateUUID(),
			user_id: user.id,
			service_name: serviceName,
			auth_token: authToken,
			refresh_token: refreshToken,
			auth_expires_at: authExpiresAt,
		},
	});
}

export function updateIntegration(integration: Integration, params) {
	delete params.id;
	delete params.created_at;
	delete params.user_id;

	return getPrisma().integration.update({
		where: {
			id: integration.id,
		},
		data: params,
	});
}

export async function getIntegration(
	user: Pick<UserAccount, 'id'>,
	intType: IntegrationType,
): Promise<Integration | null> {
	return getPrisma().integration.findFirst({
		where: {
			user_id: user.id,
			service_name: intType,
		},
	});
}
