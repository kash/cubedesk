import type {GuestMatchSolve} from '@/generated/prisma/client';
import {GameType, isMatchGuest} from '@/shared/match/consts';
import {FullMatch, MatchSession} from '@/types/match';
import {MatchSolve} from '@/types/solve';
import {PublicUserAccount} from '@/types/user';
import {createHash} from 'node:crypto';
import {z} from 'zod';

export const guestCookie = 'match_guest';

export function guestPlayerId(token: unknown, sessionId: string) {
	const parsed = z.uuid().safeParse(token);
	if (!parsed.success) return null;
	return (
		'guest:' +
		createHash('sha256')
			.update(parsed.data + ':' + sessionId)
			.digest('hex')
	);
}

export function guestPlayer(id: string, created_at: Date): PublicUserAccount {
	return {
		id,
		created_at,
		username: 'Guest',
		verified: false,
		admin: false,
		banned_forever: false,
	};
}

export function guestSolveSummary(
	solve: GuestMatchSolve,
	guestId: string,
	event: string,
): MatchSolve {
	const {id, time, raw_time, dnf, plus_two, scramble, created_at} = solve;
	return {
		id,
		time,
		raw_time,
		dnf,
		plus_two,
		scramble,
		created_at,
		user_id: guestId,
		event_type: event,
		ended_at: created_at.getTime(),
	};
}

export function playerFields(id: string) {
	return isMatchGuest(id) ? {guest_id: id} : {user_id: id};
}

export function allowsGuests(session: MatchSession) {
	return (
		session.custom_match &&
		session.match_type === GameType.HEAD_TO_HEAD &&
		session.max_players === 2 &&
		session.rated === false &&
		!!session.created_by_id
	);
}

export function canJoinAsGuest(match: FullMatch, id: string) {
	return (
		allowsGuests(match.match_session) &&
		((!match.started_at && !match.ended_at) ||
			match.participants.some((player) => player.user_id === id))
	);
}
