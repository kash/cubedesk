import {MatchConst} from '@/client/shared/match/consts';
import {socketClient} from '@/util/socket/socketio';

export function joinMatchLink(linkCode: string) {
	if (linkCode.startsWith(MatchConst.SPECTATE_LINK_CODE_PREFIX)) {
		// Join spectate room if the link code starts with "spec_"
		socketClient().emit('playerJoinedSpectateMode', linkCode);
	} else {
		// Join match room if the link code doesn't start with "spec_"
		socketClient().emit('playerJoinedMatchByLinkCode', linkCode);
	}
}
