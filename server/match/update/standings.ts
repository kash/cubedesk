import {MatchStanding, MatchUpdate, PlayerStatus} from '@/client/shared/match/types';
import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {getMatchTypeByMatch} from '@/server/match/init';
import {getMatchPlayersRoomName, getMatchSpectatorsRoomName, getRematchRoomName} from '@/server/match/match';
import MatchTypeLogic from '@/server/match/match_types/match_type_interface';
import {updateMatchWithWinner} from '@/server/match/update/on_win';
import {emitMatchStateUpdate} from '@/server/match/update/send';
import {getRoomSize, getUsersInRoom} from '@/server/match/util';
import {getMatchById} from '@/server/models/match';
import {updateMatchParticipant} from '@/server/models/match_participation';
import {FullMatch} from '@/types/match';
import {PublicUserAccount} from '@/types/user';

export async function sendMatchUpdateById(matchId: string) {
	const match = await getMatchById(matchId);
	if (!match) {
		return null;
	}

	return sendMatchUpdate(match);
}

export async function sendMatchUpdate(match: FullMatch) {
	const matchType = getMatchTypeByMatch(match);

	const [spectatorCount, playersInRoom, playersInRematchRoom] = await Promise.all([
		getRoomSize(getMatchSpectatorsRoomName(match)),
		getUsersInRoom(getMatchPlayersRoomName(match)),
		getUsersInRoom(getRematchRoomName(match)),
	]);

	const standings = getMatchStandings(match, matchType, playersInRoom);

	let winnerId: string | null = null;
	const playerUpdateTxs: Prisma.PrismaPromise<unknown>[] = [];
	const standMap = getMatchStandingsMap(standings);

	for (const player of standings) {
		const standing = standMap[player.userId];
		const won = standing.status === PlayerStatus.Won;
		const lost = standing.status === PlayerStatus.Lost;

		const promise = updateMatchParticipant(match, standing.user, {
			lost,
			won,
			position: standing.position,
		});
		playerUpdateTxs.push(promise);

		winnerId = won ? player.userId : winnerId;
	}

	await getPrisma().$transaction(playerUpdateTxs);

	let updatedMatch: FullMatch = {
		...match,
		participants: match.participants.map((participant) => {
			const standing = standMap[participant.user_id];
			if (!standing) {
				return participant;
			}

			return {
				...participant,
				won: standing.status === PlayerStatus.Won,
				lost: standing.status === PlayerStatus.Lost,
				position: standing.position ?? participant.position,
			};
		}),
	};

	// Update the match if the match is not over and the winner is set
	if (!match.ended_at && winnerId) {
		await updateMatchWithWinner(match, winnerId);
		updatedMatch = (await getMatchById(match.id)) ?? match;
	}

	const payload: MatchUpdate = {
		standings,
		match: updatedMatch,
		playersInRoomCount: playersInRoom.length,
		playersInRematchRoom,
		playersInRoom,
		spectatorCount,
		rematchRoomSize: playersInRematchRoom.length,
	};

	// Send message to client(s)
	emitMatchStateUpdate('matchUpdated', match, payload);

	return payload;
}

function getMatchStandings(
	match: FullMatch,
	matchType: MatchTypeLogic,
	playersInRoom: PublicUserAccount[],
): MatchStanding[] {
	const output: MatchStanding[] = [];

	const allPlayers = match.participants;
	const playerIdsInRoom = new Set(playersInRoom.map((player) => player.id));

	let lostCount = 0;
	let hasWinner = false;
	for (const player of allPlayers) {
		const playerStatus = matchType.playerStatus(player, match);

		let status = playerStatus.status;

		const user = player.user;
		const inRoom = playerIdsInRoom.has(user.id);

		if (player.forfeited || player.resigned) {
			status = PlayerStatus.Lost;
		} else if (!inRoom) {
			status = PlayerStatus.Disconnected;
		}

		const out: MatchStanding = {
			username: user.username,
			participantId: player.id,
			inRoom,
			userId: player.user_id,
			user,
			solveCount: player.solves.length,
			points: playerStatus.points,
			status,
		};

		if (status === PlayerStatus.Lost) {
			lostCount += 1;
		} else if (status === PlayerStatus.Won) {
			hasWinner = true;
		}

		output.push(out);
	}

	output.sort((a, b) => a.points - b.points);

	// If there is no winner, but lost count shows that player is lost, then set the winner
	if (!hasWinner && lostCount === allPlayers.length - 1) {
		for (let i = 0; i < output.length; i += 1) {
			const player = output[i];

			if (player.status !== PlayerStatus.Lost) {
				output[i].status = PlayerStatus.Won;
				break;
			}
		}
	}

	return output;
}

function getMatchStandingsMap(standings: MatchStanding[]): {[key: string]: MatchStanding} {
	const map: {[key: string]: MatchStanding} = {};

	for (let i = 0; i < standings.length; i += 1) {
		const stand = standings[i];

		map[stand.userId] = {
			...stand,
			position: i,
		};
	}

	return map;
}
