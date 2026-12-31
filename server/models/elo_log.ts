import type {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {getEloRatingColumnNameFromEventType, updateEloRating} from '@/server/models/elo_rating';
import EloRefundNotification from '@/server/resources/notification_types/elo_refund';
import {reportError} from '@/server/services/errors';
import {EmailableUser} from '@/types/user';
import {TRPCError} from '@trpc/server';

export function createEloLog(
	tx: Prisma.TransactionClient,
	input: Prisma.EloLogUncheckedCreateInput,
) {
	return tx.eloLog.create({
		data: input,
	});
}

const pageSize = 20;

async function refundableWins(
	tx: Prisma.TransactionClient,
	userId: string,
	options: {matchIds: string[]} | {cursor?: string},
) {
	const matches = await tx.match.findMany({
		where: {
			winner_id: userId,
			ended_at: {not: null},
			aborted: false,
			match_session: {rated: true, match_type: 'HEAD_TO_HEAD'},
			elo_log: {
				some: {opponent_id: userId},
				none: {refunded_at: {not: null}},
			},
			...('matchIds' in options && {id: {in: options.matchIds}}),
		},
		orderBy: [{ended_at: 'desc'}, {id: 'desc'}],
		...('matchIds' in options
			? {}
			: {
					take: pageSize + 1,
					cursor: options.cursor ? {id: options.cursor} : undefined,
				}),
		select: {
			id: true,
			ended_at: true,
			spectate_code: true,
			reports: {where: {reported_user_id: userId, resolved_at: null}, select: {id: true}},
			elo_log: {
				select: {
					id: true,
					player_id: true,
					opponent_id: true,
					event_type: true,
					elo_change: true,
					player: {
						select: {
							id: true,
							username: true,
							email: true,
							join_country: true,
							unsub_id: true,
						},
					},
				},
			},
		},
	});

	const wins = matches
		.slice(0, 'matchIds' in options ? matches.length : pageSize)
		.flatMap((match) => {
			const winner = match.elo_log.find((log) => log.player_id === userId);
			const loser = match.elo_log.find((log) => log.opponent_id === userId);
			if (
				match.elo_log.length !== 2 ||
				!winner ||
				!loser ||
				loser.player_id === userId ||
				winner.opponent_id !== loser.player_id ||
				winner.event_type !== loser.event_type ||
				winner.elo_change < 0 ||
				loser.elo_change > 0 ||
				(!winner.elo_change && !loser.elo_change)
			)
				return [];
			return [{match, winner, loser}];
		});
	return {wins, nextCursor: matches[pageSize]?.id};
}

export async function getRefundableMatches(userId: string, cursor?: string) {
	const {wins, nextCursor} = await refundableWins(getPrisma(), userId, {cursor});
	return {
		nextCursor,
		matches: wins.map(({match, winner, loser}) => ({
			id: match.id,
			endedAt: match.ended_at,
			spectateCode: match.spectate_code,
			reported: match.reports.length > 0,
			opponent: loser.player.username,
			opponentId: loser.player_id,
			eventType: winner.event_type,
			gain: winner.elo_change,
			loss: -loser.elo_change,
		})),
	};
}

export async function refundElo(
	tx: Prisma.TransactionClient,
	user: EmailableUser,
	matchIds: string[],
) {
	if (!matchIds.length) return [];
	const {wins} = await refundableWins(tx, user.id, {matchIds});
	const conflict = new TRPCError({
		code: 'CONFLICT',
		message:
			'Invalid, duplicate or already refunded match. Refresh the eligible matches and select again.',
	});
	if (wins.length !== matchIds.length) throw conflict;

	const {count} = await tx.eloLog.updateMany({
		where: {
			id: {in: wins.flatMap(({winner, loser}) => [winner.id, loser.id])},
			refunded_at: null,
		},
		data: {refunded_at: new Date()},
	});
	if (count !== wins.length * 2) throw conflict;

	const changes = new Map<string, Map<string, number>>();
	const victims = new Map<
		string,
		{player: EmailableUser; eloRefunded: number; numberOfGames: number}
	>();
	for (const {winner, loser} of wins) {
		for (const log of [winner, loser]) {
			const events = changes.get(log.player_id) ?? new Map<string, number>();
			events.set(log.event_type, (events.get(log.event_type) ?? 0) - log.elo_change);
			changes.set(log.player_id, events);
		}
		if (!loser.elo_change) continue;
		const victim = victims.get(loser.player_id) ?? {
			player: loser.player,
			eloRefunded: 0,
			numberOfGames: 0,
		};
		victim.eloRefunded -= loser.elo_change;
		victim.numberOfGames++;
		victims.set(loser.player_id, victim);
	}

	for (const userId of [...changes.keys()].sort()) {
		for (const [event, delta] of changes.get(userId)!) {
			const column = getEloRatingColumnNameFromEventType(event);
			const rating = await tx.eloRating.update({
				where: {user_id: userId},
				data: {[column]: {increment: delta}},
			});
			if (rating[column] < 0) await updateEloRating(tx, userId, event, 0);
		}
	}

	const notifications = Array.from(
		victims.values(),
		({player, eloRefunded, numberOfGames}) =>
			new EloRefundNotification(
				{user: player, triggeringUser: user, sendEmail: true},
				{eloRefunded, numberOfGames},
			),
	);
	if (notifications.length) {
		await tx.notification.createMany({
			data: notifications.map((notification) => notification.record()),
		});
	}
	return notifications;
}

export async function sendRefundEmails(notifications: EloRefundNotification[]) {
	await Promise.all(
		notifications.map((notification) =>
			notification
				.sendEmail()
				.catch((error) => reportError('Could not send Elo refund email', error)),
		),
	);
}
