import type {Profile, UserAccount} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {generateUUID} from '@/shared/code';

export function createProfileView(profile: Profile, profileUser: UserAccount, viewer: UserAccount | null | undefined) {
	return getPrisma().profileView.create({
		data: {
			id: generateUUID(),
			viewer_id: viewer?.id || null,
			profile_id: profile.id,
			profile_user_id: profileUser.id,
		},
	});
}
