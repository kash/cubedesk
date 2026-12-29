import {MatchConst} from '@/client/shared/match/consts';
import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {lockMatchPlayers} from '@/server/models/match_participation';
import {solveSummarySelect} from '@/server/models/solve';
import {publicUserInclude} from '@/server/models/user_account';
import {generateId, generateUUID} from '@/shared/code';
import {isMatchType} from '@/shared/match/consts';
import {FullMatch, Match, MatchSession, SpectatorMatch} from '@/types/match';
import dayjs from 'dayjs';

function matchInclude(includeChat?: boolean): Prisma.MatchInclude {
	let matchSessionInclude = {};

	if (includeChat) {
		matchSessionInclude = {
			matches: {
				where: {aborted: false, ended_at: {not: null}, winner_id: {not: null}},
				select: {winner_id: true, ended_at: true},
			},
			chat_messages: {
				orderBy: {
					created_at: 'asc',
				},
				include: {
					user: publicUserInclude,
				},
			},
		};
	}

	return {
		elo_log: true,
		match_session: {
			include: {
				game_options: true,
				...matchSessionInclude,
			},
		},
		participants: {
			orderBy: {
				created_at: 'desc',
			},
			include: {
				user: publicUserInclude,
				solves: {
					select: {
						...solveSummarySelect,
						id: true,
						user_id: true,
						raw_time: true,
						created_at: true,
					},
					orderBy: {
						created_at: 'asc',
					},
				},
			},
		},
	};
}

export async function lockActiveMatch(
	tx: Prisma.TransactionClient,
	matchId: string,
	userId: string,
) {
	const players = await tx.matchParticipant.findMany({
		where: {match_id: matchId},
		select: {user_id: true},
	});
	const ids = players.map((player) => player.user_id);
	if (!ids.includes(userId) || !(await lockMatchPlayers(tx, ids))) return null;

	const active = await tx.$queryRaw<{id: string}[]>`
		SELECT id FROM "match" WHERE id = ${matchId}
		AND started_at <= (NOW() AT TIME ZONE 'UTC') AND ended_at IS NULL AND NOT aborted
		AND created_at > (NOW() AT TIME ZONE 'UTC') - INTERVAL '1 day' FOR UPDATE
	`;
	if (!active.length) return null;
	return getMatchById(matchId, false, tx);
}

export async function getMatchById(
	id: string,
	includeChat?: boolean,
	tx: Prisma.TransactionClient = getPrisma(),
) {
	const match = await tx.match.findUnique({
		where: {
			id,
		},
		include: matchInclude(includeChat),
	});

	return cleanMatch(match, tx);
}

export async function getMatchBySpectateCode(code: string, includeChat?: boolean) {
	const match = await getPrisma().match.findUnique({
		where: {
			spectate_code: code,
		},
		include: matchInclude(includeChat),
	});

	const cleaned = await cleanMatch(match);
	return cleaned ? getVisibleMatch(cleaned) : null;
}

export function getVisibleMatch(match: SpectatorMatch, viewerId?: string): SpectatorMatch {
	const {link_code: _linkCode, ...spectatorMatch} = match;
	const visible = viewerId ? match : spectatorMatch;
	if (!match.match_session.rated || match.ended_at) return visible;

	const completed = Math.min(...match.participants.map((player) => player.solves.length));
	return {
		...visible,
		participants: match.participants.map((player) => {
			const hidden = player.user_id !== viewerId && player.solves.length > completed;
			return {
				...player,
				solve_started_at: null,
				has_pending_solve: hidden,
				solves: hidden ? player.solves.slice(0, completed) : player.solves,
			};
		}),
	};
}

function generateMatchCode() {
	return generateId(10);
}

export async function getMatchByLinkCode(code: string, includeChat?: boolean) {
	const match = await getPrisma().match.findUnique({
		where: {
			link_code: code,
		},
		include: matchInclude(includeChat),
	});

	return cleanMatch(match);
}

async function cleanMatch(
	match,
	tx: Prisma.TransactionClient = getPrisma(),
): Promise<FullMatch | null> {
	if (!match || !isMatchType(match.match_session.match_type)) {
		return null;
	}
	if (match.participants) {
		for (let i = 0; i < match.participants.length; i += 1) {
			const part = match.participants[i];
			part.solves = part.solves.filter((solve) => solve.user_id === part.user_id);

			for (let k = 0; k < part.solves.length; k += 1) {
				const solve = part.solves[k];

				solve.ended_at = solve.ended_at === null ? null : Number(solve.ended_at);
			}
		}
	}

	const now = new Date();
	const createdAt15 = dayjs(match.created_at).add(15, 'm').toDate();
	const createdAtOneDay = dayjs(match.created_at).add(1, 'd').toDate();

	if (
		(!match.ended_at && !match.started_at && now > createdAt15) ||
		(match.started_at && !match.ended_at && now > createdAtOneDay)
	) {
		const data = {ended_at: now, aborted: true, end_reason: 'EXPIRED'} as const;
		const result = await tx.match.updateMany({where: {id: match.id, ended_at: null}, data});
		if (!result.count) return getMatchById(match.id, true, tx);
		Object.assign(match, data);
	}

	return match;
}

export async function createMatch(
	matchSession: MatchSession,
	started?: boolean,
	tx: Prisma.TransactionClient = getPrisma(),
): Promise<Match> {
	const linkCode = generateMatchCode();
	const spectateCode = generateMatchCode();

	return tx.match.create({
		data: {
			id: MatchConst.MATCH_ID_PREFIX + generateUUID(),
			link_code: linkCode,
			spectate_code: `${MatchConst.SPECTATE_LINK_CODE_PREFIX}${spectateCode}`,
			started_at: started ? new Date() : null,
			match_session_id: matchSession.id,
		},
	});
}

export async function startMatch(tx: Prisma.TransactionClient, match: Match): Promise<boolean> {
	const res = await tx.match.updateMany({
		where: {
			id: match.id,
			started_at: null,
			ended_at: null,
		},
		data: {
			started_at: new Date(),
		},
	});

	return res.count > 0;
}
