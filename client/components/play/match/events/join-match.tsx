import {MatchUpdate} from '@/client/shared/match/types';
import {getMatchPath} from '@/components/play/helpers/links';
import {useMatchContext} from '@/components/play/match/Match';
import {useSocketListener} from '@/util/hooks/useSocketListener';
import {useHistory} from 'react-router-dom';

export function listenForJoinEvents() {
	const {match} = useMatchContext();
	const history = useHistory();

	useSocketListener('matchStarted', onJoinMatch, [match]);

	/**
	 * Called when current user joins the match or has been waiting for a match and the match starts.
	 */
	async function onJoinMatch(data: MatchUpdate) {
		// Checking to see if it's a rematch
		if (match && data.match.id !== match.id && data.match.link_code) {
			history.replace(getMatchPath(data.match.link_code));
		}
	}
}
