export const SCRAMBLE_VERSION = 3;

export enum GameType {
	HEAD_TO_HEAD = 'HEAD_TO_HEAD',
	ELIMINATION = 'ELIMINATION',
}

export function getMatchSeed(matchId: string, solveIndex: number) {
	return `${matchId}:${solveIndex}`;
}
