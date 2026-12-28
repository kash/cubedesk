import {SpectatorMatch} from '@/types/match';
import {PublicUserAccount} from '@/types/user';

export enum PlayerStatus {
	None = 'NONE',
	Disconnected = 'DISCONNECTED',
	Waiting = 'WAITING',
	Playing = 'PLAYING',
	Inactive = 'INACTIVE',
	Lost = 'LOST',
	Tie = 'TIE',
	Won = 'WON',
}

export interface MatchStanding {
	username: string | null;
	participantId: string;
	inRoom: boolean;
	userId: string;
	user: PublicUserAccount;
	solveCount: number;
	points: number;
	status: PlayerStatus;
	position?: number;
}

export interface MatchInputChatMessage {
	matchId: string;
	rawMessage: string;
	matchSessionId?: string;
	message?: string;
	badWords?: boolean;
}

export interface MatchUpdate {
	scrambleVersionMismatch?: boolean;
	match: SpectatorMatch;
	standings: MatchStanding[];
	spectatorCount: number;
	playersInRoomCount: number;
	rematchRoomSize: number;
	playersInRoom: PublicUserAccount[];
	playersInRematchRoom: PublicUserAccount[];
}

export interface UpdateRoomInfo {
	totalPlaying: number;
	totalSpectating: number;
	totalInLobby: number;
}

export interface MatchUpdateChat {
	user: PublicUserAccount;
	message: string;
	id: string;
}
