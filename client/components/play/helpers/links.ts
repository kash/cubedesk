import {GameType} from '@/shared/match/consts';

export const PLAY_PATH = '/play/';
export const ELIMINATION_PATH = '/play/elimination';

export function getChallengeLink(id: string) {
	return PLAY_PATH + 'challenge/' + id;
}

export function getGameLink(gameType: GameType, linkCode?: string) {
	if (gameType === GameType.ELIMINATION) {
		return linkCode ? `${ELIMINATION_PATH}/${linkCode}` : ELIMINATION_PATH;
	}
	return PLAY_PATH + (linkCode ?? '');
}

export function getMatchUrl(gameType: GameType, linkCode: string) {
	return window.location.origin + getGameLink(gameType, linkCode);
}
