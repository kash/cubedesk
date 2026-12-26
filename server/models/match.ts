import {MatchConst} from '@/client/shared/match/consts';
import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {MatchCacher} from '@/server/match/update/match_cacher';
import {solveSummarySelect} from '@/server/models/solve';
import {publicUserInclude} from '@/server/models/user_account';
import {generateUUID} from '@/shared/code';
import {FullMatch, Match, MatchSession, SpectatorMatch} from '@/types/match';
import {randomBytes} from 'crypto';
import dayjs from 'dayjs';

function matchInclude(includeChat?: boolean): Prisma.MatchInclude {
	let matchSessionInclude = {};

	if (includeChat) {
		matchSessionInclude = {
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

export async function getMatchById(id: string, includeChat?: boolean) {
	const match = await getPrisma().match.findUnique({
		where: {
			id,
		},
		include: matchInclude(includeChat),
	});

	return cleanMatch(match);
}

export async function getMatchBySpectateCode(code: string, includeChat?: boolean) {
	const match = await getPrisma().match.findUnique({
		where: {
			spectate_code: code,
		},
		include: matchInclude(includeChat),
	});

	const cleaned = await cleanMatch(match);
	return cleaned ? toSpectatorMatch(cleaned) : null;
}

export function toSpectatorMatch(match: FullMatch): SpectatorMatch {
	const {link_code: _linkCode, ...rest} = match;
	return rest;
}

function generateMatchCode() {
	return randomBytes(16).toString('hex');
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

async function cleanMatch(match): Promise<FullMatch | null> {
	if (!match) {
		return match;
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
		await updateMatch(match, {
			ended_at: now,
		});
		match.ended_at = now;
	}

	return match;
}

export async function createMatch(matchSession: MatchSession, started?: boolean): Promise<Match> {
	const linkCode = generateMatchCode();
	const spectateCode = generateMatchCode();

	return getPrisma().match.create({
		data: {
			id: MatchConst.MATCH_ID_PREFIX + generateUUID(),
			link_code: linkCode,
			spectate_code: `${MatchConst.SPECTATE_LINK_CODE_PREFIX}${spectateCode}`,
			started_at: started ? new Date() : null,
			match_session_id: matchSession.id,
		},
	});
}

export async function startMatch(match: Match): Promise<boolean> {
	const res = await getPrisma().match.updateMany({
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

export async function endMatchIfActive(
	match: Match,
	data: Prisma.MatchUncheckedUpdateManyInput & {ended_at: Date},
): Promise<boolean> {
	const res = await getPrisma().match.updateMany({
		where: {
			id: match.id,
			ended_at: null,
		},
		data,
	});

	if (!res.count) {
		return false;
	}

	await new MatchCacher(match.id).forceUpdateMatchCache();
	return true;
}

export async function updateMatch(match, data: Prisma.MatchUncheckedUpdateInput) {
	const updated = await getPrisma().match.update({
		where: {
			id: match.id,
		},
		data,
	});

	if (!match.ended_at && data.ended_at) {
		const matchCacher = new MatchCacher(match.id);
		await matchCacher.forceUpdateMatchCache();
	}

	return updated;
}
