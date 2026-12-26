import {endSession} from '@/util/auth/session';
import {trpc} from '@/util/trpc';

export async function logOut() {
	const user = await trpc.auth.logOut.mutate();
	if (user) await endSession('logout');
	else window.location.replace('/');
}
