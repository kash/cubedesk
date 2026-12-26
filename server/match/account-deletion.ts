import {Prisma} from '@/generated/prisma/client';
import {getSocketIO} from '@/server/match/init';
import {MatchCacher} from '@/server/match/update/match_cacher';
import {sendMatchUpdate, sendMatchUpdateById} from '@/server/match/update/standings';
import {logger} from '@/server/services/logger';

type MatchDeletion = Awaited<ReturnType<typeof prepareMatchDeletion>>;

export async function prepareMatchDeletion(tx: Prisma.TransactionClient, userId: string) {
	const affectedMatches = Prisma.sql`
		SELECT match_id FROM match_participant WHERE user_id = ${userId}
		UNION ALL SELECT id FROM "match" WHERE winner_id = ${userId}
		UNION ALL SELECT match_id FROM game_session WHERE user_id = ${userId}
		UNION ALL SELECT match_id FROM solve WHERE user_id = ${userId} AND match_id IS NOT NULL
		UNION ALL SELECT match_id FROM elo_log WHERE player_id = ${userId}
	`;
	const sessions = await tx.$queryRaw<{id: string}[]>`
		SELECT id FROM match_session WHERE id IN (
			SELECT id FROM match_session WHERE created_by_id = ${userId}
			UNION ALL SELECT match_session_id FROM chat_message WHERE user_id = ${userId}
			UNION ALL SELECT match_session_id FROM "match" WHERE id IN (${affectedMatches})
		)
		ORDER BY id FOR UPDATE
	`;
	const sessionIds = sessions.map(({id}) => id);
	const matches = await tx.$queryRaw<{id: string; ended_at: Date | null}[]>`
		SELECT id, ended_at FROM "match" WHERE id IN (
			${affectedMatches}
			UNION ALL SELECT m.id FROM "match" m
			JOIN match_session s ON s.id = m.match_session_id WHERE s.created_by_id = ${userId}
		)
		ORDER BY id FOR UPDATE
	`;
	const matchIds = matches.map(({id}) => id);
	const cancelled = await tx.match.updateManyAndReturn({
		where: {
			id: {in: matches.filter((match) => !match.ended_at).map(({id}) => id)},
			ended_at: null,
			OR: [
				{participants: {some: {user_id: userId}}},
				{participants: {none: {}}, match_session: {created_by_id: userId}},
			],
		},
		data: {aborted: true, ended_at: new Date(), winner_id: null},
		include: {match_session: {include: {game_options: true}}},
	});

	await tx.match.updateMany({
		where: {winner_id: userId, ended_at: {not: null}, aborted: false},
		data: {winner_deleted: true},
	});
	await tx.matchParticipant.updateMany({
		where: {
			match: {winner_id: userId, ended_at: {not: null}, aborted: false},
			user_id: {not: userId},
			lost: false,
			won: false,
		},
		data: {lost: true},
	});

	return {matchIds, sessionIds, cancelled};
}

function* batches(ids: string[]) {
	const size = 1000;
	for (let offset = 0; offset < ids.length; offset += size) {
		yield ids.slice(offset, offset + size);
	}
}

export async function pruneEmptyMatches(tx: Prisma.TransactionClient, changes: MatchDeletion) {
	for (const ids of batches(changes.matchIds)) {
		await tx.match.deleteMany({
			where: {
				id: {in: ids},
				participants: {none: {}},
				game_session: {none: {}},
				solves: {none: {}},
				elo_log: {none: {}},
			},
		});
	}
	for (const ids of batches(changes.sessionIds)) {
		await tx.matchSession.deleteMany({
			where: {
				id: {in: ids},
				matches: {none: {}},
				chat_messages: {none: {}},
			},
		});
	}
}

async function evictMatchCaches(matchIds: string[]) {
	for (const ids of batches(matchIds)) {
		const results = await Promise.allSettled(ids.map((id) => new MatchCacher(id).clear()));
		const failed = results.find((result) => result.status === 'rejected');
		if (failed) {
			logger.warn('Could not evict matches after account deletion', {error: failed.reason});
		}
	}
}

export async function publishMatchDeletion({matchIds, cancelled}: MatchDeletion) {
	await Promise.all([evictMatchCaches(matchIds), notifyRemainingPlayers(cancelled)]);
}

async function notifyRemainingPlayers(cancelled: MatchDeletion['cancelled']) {
	if (!getSocketIO()) {
		return;
	}
	await Promise.all(
		cancelled.map(async (match) => {
			try {
				const updated = await sendMatchUpdateById(match.id);
				const options = match.match_session.game_options;
				if (!updated && options) {
					await sendMatchUpdate({
						...match,
						match_session: {
							...match.match_session,
							created_by_id: null,
							game_options: options,
						},
						participants: [],
						elo_log: [],
					});
				}
			} catch (error) {
				logger.warn('Could not publish cancelled match', {error, matchId: match.id});
			}
		}),
	);
}
