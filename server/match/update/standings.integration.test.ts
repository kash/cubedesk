import 'dotenv/config';
import {getPrisma} from '@/server/database';
import {EloConst} from '@/server/match/pair/elo/calc_elo';
import {saveStandings} from '@/server/match/update/standings';
import {getMatchById} from '@/server/models/match';
import {randomUUID} from 'node:crypto';

const databaseTest = process.env.MATCH_DB_TESTS === '1' ? it : it.skip;

databaseTest(
	'an interrupted rated result can be retried concurrently and scored only once',
	async () => {
		const url = new URL(process.env.DATABASE_URL ?? '');
		if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
			throw new Error('Local PostgreSQL required');
		const db = getPrisma();
		const players = [randomUUID(), randomUUID()];
		const sessionId = randomUUID();
		const matchId = randomUUID();
		try {
			for (const id of players) {
				await db.userAccount.create({
					data: {
						id,
						email: id + '@cubedesk.test',
						password: 'unused',
						join_ip: '',
						join_country: '',
						profile: {create: {}},
					},
				});
			}
			await db.match.create({
				data: {
					id: matchId,
					link_code: randomUUID(),
					started_at: new Date(),
					match_session: {
						create: {
							id: sessionId,
							match_type: 'HEAD_TO_HEAD',
							rated: true,
							game_options: {create: {game_type: 'HEAD_TO_HEAD'}},
						},
					},
					participants: {
						create: players.map((user_id, index) => ({
							user_id,
							solves: {
								create: [10, 11, 12].map((time) => ({
									user_id,
									match_id: matchId,
									time: time + index * 5,
								})),
							},
						})),
					},
				},
			});
			const match = await getMatchById(matchId);
			if (!match) throw new Error('Missing match');
			const interrupted = new Error('Interrupted before commit');
			await expect(
				db.$transaction(async (tx) => {
					await saveStandings(tx, match, 'SCORE');
					throw interrupted;
				}),
			).rejects.toBe(interrupted);
			expect(await getMatchById(matchId)).toMatchObject({
				ended_at: null,
				winner_id: null,
				elo_log: [],
				participants: players.map(() => ({won: false, lost: false})),
			});

			const finish = () => db.$transaction((tx) => saveStandings(tx, match, 'SCORE'));
			expect((await Promise.all([finish(), finish()])).sort()).toEqual([false, true]);
			const result = await getMatchById(matchId);
			if (!result) throw new Error('Missing result');
			expect(result).toMatchObject({
				winner_id: players[0],
				end_reason: 'SCORE',
				ended_at: expect.any(Date),
			});
			expect(result.elo_log).toHaveLength(2);
			const duplicate = await db.eloLog.createMany({
				data: [{...result.elo_log[0], id: randomUUID()}],
				skipDuplicates: true,
			});
			expect(duplicate.count).toBe(0);
			for (const [index, user_id] of players.entries()) {
				const rating = await db.eloRating.findUniqueOrThrow({where: {user_id}});
				expect(rating.games_333_count).toBe(1);
				const player = result.participants.find((p) => p.user_id === user_id);
				expect(player).toMatchObject({won: index === 0, lost: index !== 0});
				expect(result.elo_log.find((log) => log.player_id === user_id)).toMatchObject({
					elo_change: rating.elo_333_rating - EloConst.ELO_STARTING_VALUE,
					player_new_game_count: 1,
					player_new_elo_rating: rating.elo_333_rating,
				});
			}
		} finally {
			await db.matchSession.deleteMany({where: {id: sessionId}});
			await db.userAccount.deleteMany({where: {id: {in: players}}});
			await db.$disconnect();
		}
	},
);
