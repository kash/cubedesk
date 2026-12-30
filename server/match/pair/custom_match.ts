import {getPrisma} from '@/server/database';
import {getMatchPhase, MatchPhase} from '@/server/match/authorization';
import {getMatchTypeByMatch} from '@/server/match/init';
import {getMatchPlayersRoomName, userExistsInMatch} from '@/server/match/match';
import {pairPlayersInRoom} from '@/server/match/pair/start_match';
import {sendMatchUpdateById} from '@/server/match/update/standings';
import {getClientsInRoom, getUsersInRoom, isClientInRoom, joinRoom} from '@/server/match/util';
import {lockActiveMatch} from '@/server/models/match';
import {isMatchGuest} from '@/shared/match/consts';
import {FullMatch} from '@/types/match';
import {PublicUserAccount} from '@/types/user';
import {Socket} from 'socket.io';

export async function matchPlayersInCustomMatch(
	client: Socket,
	user: PublicUserAccount,
	match: FullMatch,
) {
	const matchRoomName = getMatchPlayersRoomName(match);

	// Making sure that user is not already in match room
	if (isClientInRoom(client, matchRoomName)) {
		return;
	}

	// User probably joined through the lobby
	if (userExistsInMatch(match, user)) {
		joinRoom(client, matchRoomName);
		if (!match.ended_at) {
			await getPrisma().$transaction(async (tx) => {
				const current = await lockActiveMatch(tx, match.id, user.id);
				const player = current?.participants.find((p) => p.user_id === user.id);
				if (!player?.disconnected_at || !client.connected) return;
				await tx.matchParticipant.update({
					where: {id: player.id},
					data: {disconnected_at: null},
				});
			});
		}
		await sendMatchUpdateById(match.id);
		return;
	}

	if (!match.match_session.custom_match || getMatchPhase(match) !== MatchPhase.Waiting) {
		return;
	}

	const waitingUserIds = new Set(
		(await getUsersInRoom(matchRoomName)).map((waiting) => waiting.id),
	);
	const host = match.match_session.created_by_id;
	const guestWaiting = [...waitingUserIds].some(isMatchGuest);
	const full = waitingUserIds.size >= match.match_session.max_players;
	const otherInvitee = [...waitingUserIds].some((id) => id !== host && id !== user.id);
	if (
		!waitingUserIds.has(user.id) &&
		(guestWaiting ? user.id !== host : full || (isMatchGuest(user.id) && otherInvitee))
	) {
		client.emit('matchUnavailable');
		return;
	}

	joinRoom(client, matchRoomName);

	const clients = await getClientsInRoom(matchRoomName);
	if (clients.length > match.match_session.max_players && clients.some((c) => c.data.guest)) {
		clients.sort(
			(a, b) =>
				Number(b.data.session?.user_id === host) - Number(a.data.session?.user_id === host),
		);
	}
	const matchType = getMatchTypeByMatch(match);

	const paired = await pairPlayersInRoom(matchType.params().eventName, clients, null, {
		session: match.match_session,
		match,
	});
	if (!paired) {
		await sendMatchUpdateById(match.id);
	}
}
