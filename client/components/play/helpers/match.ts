import {MatchConst} from '@/client/shared/match/consts';
import {ClientMatch} from '@/types/match';
import {trpc} from '@/util/trpc';

export interface MatchInvite {
	match: ClientMatch;
	playerId: string;
}

export async function getExistingMatch(code: string, userId?: string): Promise<MatchInvite | null> {
	const spectator = code.startsWith(MatchConst.SPECTATE_LINK_CODE_PREFIX);
	if (!userId) {
		if (spectator) return null;
		const invite = await trpc.match.guestInvite.mutate({code});
		return invite as unknown as MatchInvite | null;
	}

	const match = spectator
		? await trpc.match.bySpectateCode.query({code})
		: await trpc.match.byLinkCode.query({code});
	return match && {playerId: userId, match: match as unknown as ClientMatch};
}
