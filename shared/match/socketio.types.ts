import {
	MatchInputChatMessage,
	MatchUpdate,
	MatchUpdateChat,
	UpdateRoomInfo,
} from '@/client/shared/match/types';
import {SocketConst} from '@/client/shared/socket_costs';
import {GameType} from '@/shared/match/consts';
import {OverlayClientEvents, OverlayServerEvents} from '@/shared/overlay';
import {PublicUserAccount} from '@/types/user';

export interface RoomSizeInfo {
	lobby?: number;
	match?: number;
}

export type LobbyEndReason =
	'expired' | 'timeout' | 'opponentLeft' | 'replaced' | 'failed' | 'cancelled';

export type LobbyUpdate =
	| {status: 'cooldown'; requestId: string; remainingMs: number}
	| ({lobbyId: string} & (
			| {status: 'searching'; requestId: string; remainingMs: number}
			| {status: 'found'; opponent: string; remainingMs: number}
			| {status: 'ended'; reason: LobbyEndReason}
			| {status: 'started'; linkCode: string}
	  ));

export interface ServerToClientEvents extends OverlayServerEvents {
	lobbyUpdate: (update: LobbyUpdate) => void;
	opponentStartedSolve: (opponent: PublicUserAccount, startedAtUnix: number) => void;
	opponentEndedSolve: (
		opponent: PublicUserAccount,
		endedAtUnix: number,
		finalTimeMillis: number,
	) => void;
	newMatchChatMessage: (data: MatchUpdateChat) => void;
	opponentLeftMatch: (opponent: PublicUserAccount, secondsToReturn: number) => void;
	opponentSolveUpdated: (opponent: PublicUserAccount, solve: {time: number}) => void;
	opponentSolveSaved: (opponent: PublicUserAccount, solve: {time: number}) => void;
	opponentResignedMatch: (opponent: PublicUserAccount) => void;
	opponentForfeitedMatch: (opponent: PublicUserAccount) => void;
	opponentAbortedMatch: (opponent: PublicUserAccount) => void;
	matchUpdated: (data: MatchUpdate) => void;
	matchStarted: (data: MatchUpdate) => void;
	lobbyInfoUpdated: (data: UpdateRoomInfo) => void;
	inactivityBeforeSolveStartsWarning: (
		opponent: PublicUserAccount,
		secondsToStart: number,
	) => void;
	solveTakingTooLongWarning: (opponent: PublicUserAccount, secondsToFinish: number) => void;
	roomSizeUpdate: (data: Partial<Record<GameType, RoomSizeInfo>>) => void;
}

export interface ClientToServerEvents extends OverlayClientEvents {
	playerJoinedLobby: (requestId: string) => void;
	playerReadyForMatch: (lobbyId: string) => void;
	playerLeftLobby: () => void;
	playerStartedSolve: (matchId: string, startedAtUnix: number, round?: number) => void;
	playerEndedSolve: (matchId: string, endedAtUnix: number, finalTimeMillis: number) => void;
	playerResignedMatch: (matchId: string) => void;
	playerAbortedMatch: (matchId: string) => void;
	playedDnfSolve: (matchId: string, solve: {time: number}) => void;
	playerPlusTwoSolve: (matchId: string, solve: {time: number}) => void;
	playerLeftGame: (matchId: string) => void;
	matchHeartbeat: (matchId: string) => void;
	playerSentChatMessage: (data: MatchInputChatMessage) => void;
	playerLeftRematchQueue: (matchId: string) => void;
	playerJoinedRematchQueue: (matchId: string) => void;
	playerJoinedMatchByLinkCode: (linkCode: string) => void;
	playerJoinedSpectateMode: (spectateCode: string) => void;
	[SocketConst.WATCH_ROOM_SIZES]: () => void;
	[SocketConst.STOP_WATCHING_ROOM_SIZES]: () => void;
}
