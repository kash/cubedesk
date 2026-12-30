import {getPrisma} from '@/server/database';
import {getMatchPlayersRoomName} from '@/server/match/match';
import {getDeadline} from '@/server/match/update/player_activity';
import {emitMatchUpdate} from '@/server/match/update/send';
import {saveStandings, sendMatchUpdateById} from '@/server/match/update/standings';
import {getClientsInRoom} from '@/server/match/util';
import {lockActiveMatch} from '@/server/models/match';

type ExitReason = 'RESIGNATION' | 'ABORT' | 'DISCONNECT' | 'INACTIVITY' | 'SOLVE_TIMEOUT';

export async function resignMatch(matchId: string, userId: string, reason: ExitReason) {
	const result = await getPrisma().$transaction(async (tx) => {
		const match = await lockActiveMatch(tx, matchId, userId);
		const player = match?.participants.find((p) => p.user_id === userId);
		if (!match || !player || player.lost || player.won) return;

		const played = match.participants.some((p) => p.solves.length);
		if (reason === 'ABORT' && played) return;

		let empty = false;
		const forfeit = reason !== 'RESIGNATION' && reason !== 'ABORT';
		if (forfeit) {
			const deadline = getDeadline(player, match.participants);
			if (!deadline || deadline.reason !== reason || deadline.at > Date.now()) return;
			const clients = await getClientsInRoom(getMatchPlayersRoomName(match));
			const present = new Set(
				clients.map((client) => client.data.session?.user_id ?? client.data.guest?.id),
			);
			if (reason === 'DISCONNECT' && present.has(userId)) return;
			empty = !match.participants.some((p) => present.has(p.user_id));
			if (
				!empty &&
				!match.participants.some(
					(p) => p.user_id !== userId && !p.lost && present.has(p.user_id),
				)
			) {
				return;
			}
			if (
				empty &&
				match.participants.some(
					(p) =>
						!p.disconnected_at ||
						(getDeadline(p, match.participants)?.at ?? 0) > Date.now(),
				)
			)
				return;
		}

		const cancelled = !played || empty;
		const flags = {
			abandoned: cancelled,
			resigned: reason === 'RESIGNATION',
			forfeited: forfeit,
		};
		if (cancelled) {
			const {count} = await tx.match.updateMany({
				where: {id: match.id, ended_at: null},
				data: {
					aborted: true,
					winner_id: null,
					ended_at: new Date(),
					end_reason: empty ? 'EMPTY_ROOM' : reason,
				},
			});
			if (count !== 1) return;
			await tx.matchParticipant.updateMany({
				where: {match_id: matchId},
				data: {lost: false, won: false, aborted: true},
			});
		} else {
			Object.assign(player, flags);
			if (!(await saveStandings(tx, match, reason))) return;
		}

		await tx.matchParticipant.updateMany({
			where: {match_id: matchId, ...(!empty && {id: player.id})},
			data: flags,
		});
		return {user: player.user, cancelled, forfeit};
	});

	if (!result) return;
	const event = result.cancelled
		? 'opponentAbortedMatch'
		: result.forfeit
			? 'opponentForfeitedMatch'
			: 'opponentResignedMatch';
	emitMatchUpdate(event, {id: matchId}, result.user);
	await sendMatchUpdateById(matchId);
}
