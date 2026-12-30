import {getPrisma} from '@/server/database';
import {playerFields} from '@/server/match/guest';
import {userExistsInMatch} from '@/server/match/match';
import {getMatchById} from '@/server/models/match';
import {MATCH_TYPES} from '@/shared/match/consts';
import {FullMatch, Match} from '@/types/match';
import {PublicUserAccount} from '@/types/user';

export enum MatchPhase {
	Waiting = 'waiting',
	Active = 'active',
	Ended = 'ended',
}

export function getMatchPhase(match: Pick<Match, 'started_at' | 'ended_at'>): MatchPhase {
	if (match.ended_at) {
		return MatchPhase.Ended;
	}

	if (match.started_at) {
		return MatchPhase.Active;
	}

	return MatchPhase.Waiting;
}

export type ParticipantMatchRef = Pick<
	Match,
	'id' | 'match_session_id' | 'started_at' | 'ended_at'
>;

export async function getParticipantMatchRef(
	user: Pick<PublicUserAccount, 'id'>,
	matchId: unknown,
	phases: MatchPhase[] = [],
	options?: {unratedOnly: boolean},
): Promise<ParticipantMatchRef | null> {
	if (typeof matchId !== 'string' || !matchId) {
		return null;
	}

	const participant = await getPrisma().matchParticipant.findFirst({
		where: {
			match_id: matchId,
			...playerFields(user.id),
			match: {
				match_session: {
					match_type: {in: [...MATCH_TYPES]},
					OR: options?.unratedOnly ? [{rated: false}, {rated: null}] : undefined,
				},
			},
		},
		select: {
			match: {
				select: {
					id: true,
					match_session_id: true,
					started_at: true,
					ended_at: true,
				},
			},
		},
	});
	const match = participant?.match;
	if (!match) {
		return null;
	}

	if (phases.length && !phases.includes(getMatchPhase(match))) {
		return null;
	}

	return match;
}

export async function getParticipantMatch(
	user: PublicUserAccount,
	matchId: unknown,
	phases: MatchPhase[] = [],
): Promise<FullMatch | null> {
	if (typeof matchId !== 'string' || !matchId) {
		return null;
	}

	const match = await getMatchById(matchId);
	if (!match || !userExistsInMatch(match, user)) {
		return null;
	}

	if (phases.length && !phases.includes(getMatchPhase(match))) {
		return null;
	}

	return match;
}
