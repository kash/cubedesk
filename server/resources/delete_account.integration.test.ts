import 'dotenv/config';
import {
	getHeadToHeadPlayerStatusInfo,
	getHeadToHeadSolveRowInfo,
} from '@/client/shared/game-logic/head-to-head';
import {PlayerStatus} from '@/client/shared/match/types';
import {getPrisma} from '@/server/database';
import {getMatchById} from '@/server/models/match';
import {completedMatchResult} from '@/server/models/match_participation';
import {deleteAccountData} from '@/server/resources/delete_account';
import {randomUUID} from 'node:crypto';

const databaseTest = process.env.DELETION_DB_TESTS === '1' ? it : it.skip;

databaseTest(
	'deleting a queued moderator preserves the other player’s records and results',
	async () => {
		const url = new URL(process.env.DATABASE_URL ?? '');
		if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
			throw new Error('Local PostgreSQL required');
		const db = getPrisma();
		const rollback = new Error('Rollback fixture');
		const host = randomUUID();
		const guest = randomUUID();
		const path = `images/${host}.png`;
		try {
			const exercise = db.$transaction(
				async (tx) => {
					await tx.userAccount.createMany({
						data: [host, guest].map((id) => ({
							id,
							email: id + '@cubedesk.test',
							password: 'unused',
							join_ip: '',
							join_country: '',
						})),
					});
					const session = await tx.matchSession.create({
						data: {
							created_by_id: host,
							custom_match: true,
							match_type: 'HEAD_TO_HEAD',
							game_options: {create: {game_type: 'HEAD_TO_HEAD'}},
							chat_messages: {create: {user_id: guest, message: 'hello'}},
						},
					});
					const match = await tx.match.create({
						data: {
							match_session_id: session.id,
							link_code: randomUUID(),
							winner_id: host,
							ended_at: new Date(),
							participants: {
								create: [
									{user_id: host, won: true},
									{user_id: guest, lost: true},
								],
							},
						},
					});
					const participant = await tx.matchParticipant.findFirstOrThrow({
						where: {match_id: match.id, user_id: guest},
					});
					const game = await tx.gameSession.create({
						data: {user_id: guest, match_id: match.id, game_type: 'HEAD_TO_HEAD'},
					});
					const solve = await tx.solve.create({
						data: {
							user_id: guest,
							match_id: match.id,
							game_session_id: game.id,
							match_participant_id: participant.id,
							time: 12,
						},
					});
					await tx.matchLobby.create({
						data: {
							user_id: host,
							event_type: '333',
							game_type: 'HEAD_TO_HEAD',
							player_count: 2,
							elo: 1000,
							client_id: randomUUID(),
						},
					});
					const ban = await tx.banLog.create({
						data: {created_by_id: host, banned_user_id: guest, reason: 'fixture'},
					});
					const badge = await tx.badgeType.create({
						data: {
							created_by_id: host,
							name: 'fixture',
							description: 'fixture',
							color: 'blue',
							badges: {create: {user_id: guest}},
						},
					});
					await tx.image.create({data: {user_id: host, storage_path: path}});
					await tx.emailLog.create({
						data: {
							user_id: host,
							email: 'fixture',
							subject: 'fixture',
							template: 'forgot_password',
							vars: 'fixture',
						},
					});

					const unresolved = await tx.match.create({
						data: {
							match_session_id: session.id,
							link_code: randomUUID(),
							ended_at: new Date(),
							participants: {create: {user_id: guest, lost: true}},
						},
					});
					await deleteAccountData(tx, host);
					expect(
						await tx.matchParticipant.count({
							where: {match_id: unresolved.id, ...completedMatchResult},
						}),
					).toBe(0);
					expect(await tx.matchLobby.count({where: {user_id: host}})).toBe(0);
					expect(await tx.emailLog.count({where: {user_id: host}})).toBe(0);
					expect(await tx.uploadCleanup.count({where: {storage_path: path}})).toBe(1);
					expect(await tx.banLog.findUnique({where: {id: ban.id}})).toMatchObject({
						created_by_id: null,
						active: true,
					});
					expect(
						await tx.badge.count({where: {user_id: guest, badge_type_id: badge.id}}),
					).toBe(1);
					expect(
						await tx.chatMessage.count({where: {match_session_id: session.id}}),
					).toBe(1);
					expect(await tx.solve.findUnique({where: {id: solve.id}})).toMatchObject({
						game_session_id: game.id,
						user_id: guest,
					});
					const history = await tx.match.findUniqueOrThrow({
						where: {id: match.id},
						include: {participants: {where: completedMatchResult}},
					});
					expect(history.winner_id).toBeNull();
					expect(history.participants).toEqual([participant]);
					const clientMatch = await getMatchById(match.id, false, tx);
					if (!clientMatch) throw new Error('Missing match');
					const solves = [{...solve, event_type: '333', scramble: '', ended_at: null}];
					expect(
						getHeadToHeadPlayerStatusInfo(guest, 0, solves, clientMatch).status,
					).toBe(PlayerStatus.Lost);
					expect(
						getHeadToHeadSolveRowInfo(guest, 0, solves, clientMatch).solveStatus,
					).toBe(PlayerStatus.None);

					await deleteAccountData(tx, guest);
					expect(await tx.matchSession.count({where: {id: session.id}})).toBe(0);
					expect(
						await tx.gameOptions.count({where: {match_session_id: session.id}}),
					).toBe(0);
					throw rollback;
				},
				{timeout: 15000},
			);
			await expect(exercise).rejects.toBe(rollback);
			expect(await db.uploadCleanup.count({where: {storage_path: path}})).toBe(0);
		} finally {
			await db.$disconnect();
		}
	},
	20000,
);
