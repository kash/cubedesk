import type {MatchEndReason, Prisma} from '@/generated/prisma/client';
import {MatchStanding, MatchUpdate, PlayerStatus} from '@/client/shared/match/types';
import {getMatchTypeByMatch} from '@/server/match/init';
import {
	getMatchPlayersRoomName,
	getMatchSpectatorsRoomName,
	getRematchRoomName,
} from '@/server/match/match';
import MatchTypeLogic from '@/server/match/match_types/match_type_interface';
import {updateMatchWithWinner} from '@/server/match/update/on_win';
import {emitMatchStateUpdate} from '@/server/match/update/send';
import {
	differentScramblers,
	getPlayersInRoom,
	getRoomSize,
	getUsersInRoom,
} from '@/server/match/util';
import {getMatchById} from '@/server/models/match';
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

	const [spectatorCount, players, playersInRematchRoom] = await Promise.all([
		getRoomSize(getMatchSpectatorsRoomName(match)),
		getPlayersInRoom(getMatchPlayersRoomName(match)),
		getUsersInRoom(getRematchRoomName(match)),
	]);

	const playersInRoom = players.map(({user}) => user);
	const standings = getMatchStandings(match, matchType, playersInRoom);

	const payload: MatchUpdate = {
		standings,
		scrambleVersionMismatch: differentScramblers(
			players,
			match.match_session.game_options.event_type,
		),
		match,
		playersInRoomCount: playersInRoom.length,
		playersInRematchRoom,
		playersInRoom,
		spectatorCount,
		rematchRoomSize: playersInRematchRoom.length,
	};

	// Send message to client(s)
	emitMatchStateUpdate('matchUpdated', payload, players);

	return payload;
}

export async function saveStandings(
	tx: Prisma.TransactionClient,
	match: FullMatch,
	reason: MatchEndReason,
): Promise<boolean> {
	if (match.ended_at || match.aborted) return false;
	const standings = getMatchStandings(match, getMatchTypeByMatch(match));
	const winnerId = standings.find((player) => player.status === PlayerStatus.Won)?.userId;
	if (winnerId && !(await updateMatchWithWinner(tx, match, winnerId, reason))) return false;

	for (const [position, player] of standings.entries()) {
		await tx.matchParticipant.update({
			where: {id: player.participantId},
			data: {
				won: winnerId === player.userId,
				lost: winnerId ? winnerId !== player.userId : player.status === PlayerStatus.Lost,
				position,
			},
		});
	}
	return true;
}

function getMatchStandings(
	match: FullMatch,
	matchType: MatchTypeLogic,
	playersInRoom?: PublicUserAccount[],
): MatchStanding[] {
	const output: MatchStanding[] = [];

	const allPlayers = match.participants;
	const playerIdsInRoom = new Set(playersInRoom?.map((player) => player.id));

	let lostCount = 0;
	let hasWinner = false;
	for (const player of allPlayers) {
		const playerStatus = matchType.playerStatus(player, match);

		let status = playerStatus.status;

		const user = player.user;
		const inRoom = playerIdsInRoom.has(user.id);

		if (match.ended_at) {
			status = PlayerStatus.None;
			if (!match.aborted && player.won) {
				status = PlayerStatus.Won;
			} else if (!match.aborted && player.lost) {
				status = PlayerStatus.Lost;
			}
		} else if (player.forfeited || player.resigned) {
			status = PlayerStatus.Lost;
		} else if (playersInRoom && !inRoom && status !== PlayerStatus.Won) {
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

	// If there is no winner, but lost count shows that player is lost, then set the winner
	if (
		!match.ended_at &&
		match.started_at &&
		allPlayers.length > 1 &&
		!hasWinner &&
		lostCount === allPlayers.length - 1
	) {
		for (let i = 0; i < output.length; i += 1) {
			const player = output[i];

			if (player.status !== PlayerStatus.Lost) {
				output[i].status = PlayerStatus.Won;
				break;
			}
		}
	}

	return output.sort(
		(a, b) =>
			Number(b.status === PlayerStatus.Won) - Number(a.status === PlayerStatus.Won) ||
			b.points - a.points ||
			a.participantId.localeCompare(b.participantId),
	);
}
