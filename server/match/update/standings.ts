import {MatchStanding, MatchUpdate, PlayerStatus} from '@/client/shared/match/types';
import {getPrisma} from '@/server/database';
import {getMatchTypeByMatch} from '@/server/match/init';
import {
	getMatchPlayersRoomName,
	getMatchSpectatorsRoomName,
	getRematchRoomName,
} from '@/server/match/match';
import MatchTypeLogic from '@/server/match/match_types/match_type_interface';
import {MatchCacher} from '@/server/match/update/match_cacher';
import {updateMatchWithWinner} from '@/server/match/update/on_win';
import {emitMatchStateUpdate} from '@/server/match/update/send';
import {
	differentScramblers,
	getPlayersInRoom,
	getRoomSize,
	getUsersInRoom,
} from '@/server/match/util';
import {getMatchById} from '@/server/models/match';
import {lockMatchPlayers} from '@/server/models/match_participation';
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
	let standings = getMatchStandings(match, matchType, playersInRoom);
	let updatedMatch = match;
	if (match.started_at && !match.ended_at && standings.length) {
		const winnerId = standings.find((player) => player.status === PlayerStatus.Won)?.userId;
		const saved = await saveStandings(match, standings, winnerId);
		if (!saved) {
			return null;
		}

		if (winnerId) {
			await new MatchCacher(match.id).clear();
		}
		const current = await getMatchById(match.id);
		if (!current) {
			return null;
		}
		updatedMatch = current;
		if (current.ended_at) {
			standings = getMatchStandings(current, matchType, playersInRoom);
		}
	}

	const payload: MatchUpdate = {
		standings,
		scrambleVersionMismatch: differentScramblers(
			players,
			match.match_session.game_options.event_type,
		),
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

async function saveStandings(match: FullMatch, standings: MatchStanding[], winnerId?: string) {
	return getPrisma().$transaction(async (tx) => {
		const playerIds = standings.map((player) => player.userId);
		if (winnerId && !(await lockMatchPlayers(tx, playerIds))) {
			return false;
		}

		const active = await tx.$queryRaw<{id: string}[]>`
			SELECT id FROM "match" WHERE id = ${match.id} AND ended_at IS NULL FOR UPDATE
		`;
		if (!active.length) {
			return false;
		}

		for (const [position, player] of standings.entries()) {
			await tx.matchParticipant.update({
				where: {id: player.participantId},
				data: {
					won: winnerId === player.userId,
					lost: winnerId
						? winnerId !== player.userId
						: player.status === PlayerStatus.Lost,
					position,
				},
			});
		}

		if (winnerId) {
			await updateMatchWithWinner(tx, match, winnerId);
		}
		return true;
	});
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

		if (match.ended_at) {
			status = PlayerStatus.None;
			if (!match.aborted && player.won) {
				status = PlayerStatus.Won;
			} else if (!match.aborted && player.lost) {
				status = PlayerStatus.Lost;
			}
		} else if (player.forfeited || player.resigned) {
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

	return output;
}
