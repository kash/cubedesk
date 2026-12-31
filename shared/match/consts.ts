export const SCRAMBLE_VERSION = 3;
export const MAX_REFUND_MATCHES = 100;

export enum GameType {
	HEAD_TO_HEAD = 'HEAD_TO_HEAD',
	ELIMINATION = 'ELIMINATION',
	BLITZ = 'BLITZ',
}

export const MATCH_TYPES = [GameType.HEAD_TO_HEAD] as const;
export type MatchType = (typeof MATCH_TYPES)[number];

export function isMatchType(gameType: string): gameType is MatchType {
	return MATCH_TYPES.some((type) => type === gameType);
}

export function getMatchSeed(matchId: string, solveIndex: number) {
	return `${matchId}:${solveIndex}`;
}

export function isMatchGuest(id: string) {
	return id.startsWith('guest:');
}
