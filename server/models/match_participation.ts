import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {EloConst} from '@/server/match/pair/elo/calc_elo';
import {GameType} from '@/shared/match/consts';
import {getRoundWinner} from '@/shared/match/round';

export const completedMatchResult = {
	match: {
		ended_at: {not: null},
		aborted: false,
		OR: [{winner_id: {not: null}}, {guest_winner_id: {not: null}}, {winner_deleted: true}],
	},
} satisfies Prisma.MatchParticipantWhereInput;

export async function lockMatchPlayers(tx: Prisma.TransactionClient, playerIds: string[]) {
	const players = await tx.$queryRaw<{id: string}[]>`
		SELECT id FROM user_account WHERE id IN (${Prisma.join(playerIds)}) ORDER BY id FOR KEY SHARE
	`;
	return players.length === playerIds.length;
}

export async function getRankedOverview(userId: string) {
	const prisma = getPrisma();
	const where = {
		...completedMatchResult.match,
		participants: {some: {user_id: userId}},
		match_session: {
			match_type: GameType.HEAD_TO_HEAD,
			rated: true,
			max_players: 2,
			game_options: {event_type: '333'},
		},
	} satisfies Prisma.MatchWhereInput;

	const [rating, played, wins, recent] = await Promise.all([
		prisma.eloRating.findUnique({
			where: {user_id: userId},
			select: {elo_333_rating: true},
		}),
		prisma.match.count({where}),
		prisma.match.count({where: {...where, winner_id: userId}}),
		prisma.match.findMany({
			where,
			orderBy: [{ended_at: 'desc'}, {id: 'desc'}],
			take: 10,
			select: {
				winner_id: true,
				link_code: true,
				ended_at: true,
				end_reason: true,
				elo_log: {
					where: {player_id: userId, event_type: '333'},
					select: {elo_change: true, refunded_at: true},
				},
				participants: {
					select: {
						user_id: true,
						resigned: true,
						forfeited: true,
						user: {
							select: {
								id: true,
								username: true,
								verified: true,
								profile: {
									select: {pfp_image: {select: {storage_path: true}}},
								},
							},
						},
						solves: {
							orderBy: {created_at: 'asc'},
							select: {user_id: true, time: true, dnf: true},
						},
					},
				},
			},
		}),
	]);

	return {
		elo: rating?.elo_333_rating ?? EloConst.ELO_STARTING_VALUE,
		wins,
		losses: played - wins,
		matches: recent.map((match) => {
			const log = match.elo_log[0];
			const players = match.participants.map((player) => ({
				...player,
				solves: player.solves.filter((solve) => solve.user_id === player.user_id),
			}));
			const opponent = players.find((player) => player.user_id !== userId);
			const resigned = players.some((player) => player.resigned);
			const forfeited = players.some((player) => player.forfeited);
			const score = [0, 0];
			if (opponent) {
				for (let i = 0; i < opponent.solves.length; i++) {
					const winner = getRoundWinner(players, i);
					if (winner) score[winner.user_id === userId ? 0 : 1]++;
				}
			}
			return {
				code: match.link_code,
				endedAt: match.ended_at,
				reason:
					match.end_reason ?? (resigned ? 'RESIGNATION' : forfeited ? 'FORFEIT' : null),
				opponent: opponent?.user ?? null,
				won: match.winner_id === userId,
				score: opponent ? score : null,
				eloChange: log?.refunded_at ? 0 : (log?.elo_change ?? null),
				refunded: !!log?.refunded_at,
			};
		}),
	};
}
