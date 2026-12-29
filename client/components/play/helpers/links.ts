export const PLAY_PATH = '/play/';
export const DAILY_PATH = '/play/daily';
export const ELIMINATION_PATH = '/play/elimination';

export function getChallengeLink(id: string) {
	return PLAY_PATH + 'challenge/' + id;
}

export function getMatchPath(linkCode: string) {
	return PLAY_PATH + linkCode;
}

export function getMatchSharePath(linkCode: string) {
	return `/p/${linkCode}`;
}

export function getMatchUrl(linkCode: string) {
	const origin = window.location.origin.replace('://www.', '://');
	return origin + getMatchSharePath(linkCode);
}
