import type {LobbyPace} from '@/server/match/session';
import {MatchRoom} from '@/client/shared/match/events';
import {getLobbyRoomName} from '@/server/match/match';
import {EloConst} from '@/server/match/pair/elo/calc_elo';
import {getLobbyPlayers} from '@/server/match/util';
import {GameType} from '@/shared/match/consts';
import {MatchLobby} from '@/types/match';

const MIN_ELO_DIFF = 100;
export const MAX_TIME_IN_LOBBY_MS = 5 * 60 * 1000;
const MAX_ELO_DIFF = 900;
const NEUTRAL_PACE_GAP = 0.2;
const INITIAL_PACE_GAP = 0.6;
const PACE_GAP_SCALE = MIN_ELO_DIFF / (INITIAL_PACE_GAP - NEUTRAL_PACE_GAP);

function getMatchScore(eloDiff: number, a?: LobbyPace, b?: LobbyPace) {
	if (!a || !b) return eloDiff;

	const relativeGap = Math.abs(a.seconds - b.seconds) / Math.max(a.seconds, b.seconds);
	const paceScore = (relativeGap - NEUTRAL_PACE_GAP) * PACE_GAP_SCALE;
	const establishedGames = EloConst.ELO_LOWER_GAME_COUNT_BOUND;
	const ratingWeight =
		(Math.min(a.games, establishedGames) + Math.min(b.games, establishedGames)) /
		(2 * establishedGames);
	return ratingWeight * eloDiff + (1 - ratingWeight) * paceScore;
}

export async function getPlayerPairsByGameType(gameType: GameType, matchLobby: MatchLobby[]) {
	if (!matchLobby.length) return {remove: [], pair: []};
	const now = new Date();

	const recsByElo = sortMatchLobbyRecords(matchLobby, 'elo');
	const recsByWait = sortMatchLobbyRecords(matchLobby, 'created_at');

	const playerPairs: [MatchLobby, MatchLobby][] = [];
	const lobbyRoomName = getLobbyRoomName(gameType, MatchRoom.LOBBY);

	const players = await getLobbyPlayers(lobbyRoomName);
	const processedUserIds: Record<string, MatchLobby> = {};

	for (const rec of recsByWait) {
		const recElo = rec.elo;

		if (processedUserIds[rec.user_id]) {
			continue;
		}

		// Client has been in lobby for too long
		const msInLobby = now.getTime() - rec.created_at.getTime();
		const player = players.get(rec.client_id);
		if (msInLobby >= MAX_TIME_IN_LOBBY_MS || !player) {
			processedUserIds[rec.user_id] = rec;
			continue;
		}

		const maxDiff = getMaxEloDiff(now, rec.created_at);

		const lowerEloBound = recElo - maxDiff;
		const upperEloBound = recElo + maxDiff;

		const lowerIndex = findLobbyRecordIndexWithTargetElo(recsByElo, lowerEloBound).min;
		const upperIndex = findLobbyRecordIndexWithTargetElo(recsByElo, upperEloBound).max;

		let pairedUser: MatchLobby | null = null;
		let bestScore = Infinity;
		for (let i = lowerIndex; i < upperIndex; i++) {
			const candidate = recsByElo[i];
			if (candidate.user_id === rec.user_id || processedUserIds[candidate.user_id]) {
				continue;
			}
			const opponent = players.get(candidate.client_id);
			if (!opponent) {
				// Remove from lobby if client is not in lobby anymore
				processedUserIds[candidate.user_id] = candidate;
				continue;
			}
			if (opponent.scrambleVersion !== player.scrambleVersion) continue;

			const matchScore = getMatchScore(
				Math.abs(candidate.elo - recElo),
				player.pace,
				opponent.pace,
			);
			if (matchScore > maxDiff) continue;

			const waitSeconds = (now.getTime() - candidate.created_at.getTime()) / 1000;
			const score = matchScore - Math.min(10, waitSeconds);
			if (score < bestScore) {
				pairedUser = candidate;
				bestScore = score;
			}
		}

		if (pairedUser) {
			playerPairs.push([rec, pairedUser]);
			processedUserIds[rec.user_id] = rec;
			processedUserIds[pairedUser.user_id] = pairedUser;
		}
	}

	return {
		remove: Object.values(processedUserIds),
		pair: playerPairs,
	};
}

function sortMatchLobbyRecords(matchLobby: MatchLobby[], orderBy: string) {
	return [...matchLobby].sort((a, b) => a[orderBy] - b[orderBy]);
}

function findLobbyRecordIndexWithTargetElo(recsByElo: MatchLobby[], targetElo: number) {
	let min = 0;
	let max = recsByElo.length;

	while (min < max) {
		const midIndex = Math.floor((min + max) / 2);
		const midRec = recsByElo[midIndex];
		if (midRec.elo > targetElo) {
			max = midIndex;
		} else {
			min = midIndex + 1;
		}
	}

	return {
		min,
		max,
	};
}

function getMaxEloDiff(now: Date, createdAt: Date) {
	const diffSeconds = Math.floor((now.getTime() - createdAt.getTime()) / 1000);

	// Looks weird, but it works. The math's been worked out
	const diff = MIN_ELO_DIFF + Math.pow(diffSeconds, 2.1);
	return Math.min(MAX_ELO_DIFF, diff);
}
