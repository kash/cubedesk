import type {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {allowsGuests, guestSolveSummary} from '@/server/match/guest';
import {getSocketIO} from '@/server/match/init';
import {
	isCurrentRound,
	MAX_SOLVE_TIME_MS,
	RECONNECT_MS,
} from '@/server/match/update/player_activity';
import {emitMatchUpdate} from '@/server/match/update/send';
import {saveStandings, sendMatchUpdateById} from '@/server/match/update/standings';
import {lockActiveMatch} from '@/server/models/match';
import {insertSolve} from '@/server/models/solve';
import {withSyncRev} from '@/server/models/sync';
import {logger} from '@/server/services/logger';
import {getMatchSeed} from '@/shared/match/consts';
import {FullMatch, FullMatchParticipant} from '@/types/match';
import {MatchSolve, SolveInput} from '@/types/solve';
import {generateScramble} from '@/util/scramble/generate';
import {TRPCError} from '@trpc/server';

const DEVICE_TOLERANCE_MS = 500;
const DELIVERY_TOLERANCE_MS = 5_000;

type RoundSolve = {
	kind: 'create';
	solve: SolveInput;
	round: number;
};
type NewMatchSolve = RoundSolve & {
	receivedAt: number;
	refreshLastSolveAt: boolean;
};
type MatchPenalty = {kind: 'penalty'; solveId: string; penalty: 'dnf' | 'plus_two'};

function validateMatchSolve(match: FullMatch, player: FullMatchParticipant, change: RoundSolve) {
	const {solve: input, round} = change;
	if (!isCurrentRound(player, match.participants, round)) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'This is not the current round.'});
	}
	if (input.id && player.solves.some((solve) => solve.id === input.id)) {
		throw new TRPCError({code: 'CONFLICT', message: 'This solve has already been saved.'});
	}
	if (input.session_id != null || input.trainer_name || input.training_session_id != null) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid game session.'});
	}

	const {time, raw_time: raw, dnf, plus_two: plusTwo} = input;
	if (raw == null || !Number.isFinite(raw) || raw < 0 || (!dnf && raw === 0)) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid solve time.'});
	}
	const expected = dnf ? -1 : raw + (plusTwo ? 2 : 0);
	if (
		(dnf && plusTwo) ||
		time == null ||
		!Number.isFinite(time) ||
		Math.abs(time - expected) > 1e-9
	) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'The time and penalty do not agree.'});
	}
	return {...input, raw_time: raw, time: expected};
}

function validateRatedSolve(
	match: FullMatch,
	player: FullMatchParticipant,
	input: ReturnType<typeof validateMatchSolve>,
	{round, receivedAt}: NewMatchSolve,
) {
	const {raw_time: raw, started_at: start, ended_at: end, dnf, plus_two: plusTwo} = input;
	if (player.disconnected_at && receivedAt - player.disconnected_at.getTime() >= RECONNECT_MS) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'The time to reconnect has expired.'});
	}
	const event = match.match_session.game_options.event_type;
	const ms = Math.round(raw * 1000);
	if (ms <= 0 || ms / 1000 !== raw || (event === '333' && ms < 1000) || ms > MAX_SOLVE_TIME_MS) {
		throw new TRPCError({
			code: 'BAD_REQUEST',
			message: 'Rated 3×3 solves must take between 1 and 120 seconds.',
		});
	}
	const startedAt = player.solve_started_at?.getTime();
	if (
		!startedAt ||
		!start ||
		!end ||
		start <= 0 ||
		end <= start ||
		Math.abs(end - start - ms) > DEVICE_TOLERANCE_MS ||
		Math.abs(receivedAt - startedAt - ms) > DELIVERY_TOLERANCE_MS
	) {
		throw new TRPCError({
			code: 'BAD_REQUEST',
			message: 'This time could not be verified. Please solve this round again.',
		});
	}
	if (
		match.participants.length !== 2 ||
		input.event_type !== event ||
		!input.scramble ||
		input.scramble !== generateScramble(event, getMatchSeed(match.id, round))
	) {
		throw new TRPCError({
			code: 'BAD_REQUEST',
			message: 'This scramble does not match the current round.',
		});
	}
	return {
		...input,
		time: dnf ? -1 : (ms + (plusTwo ? 2000 : 0)) / 1000,
		started_at: startedAt,
		ended_at: startedAt + ms,
	};
}

async function createMatchSolve(
	tx: Prisma.TransactionClient,
	rev: number,
	match: FullMatch,
	player: FullMatchParticipant,
	input: ReturnType<typeof validateMatchSolve>,
	change: NewMatchSolve,
) {
	const session = {
		user_id: player.user_id,
		match_id: match.id,
		game_type: match.match_session.match_type,
	};
	let game = await tx.gameSession.findFirst({
		where: {...session, id: input.game_session_id ?? undefined},
		select: {id: true},
	});
	if (!game) {
		if (input.game_session_id != null) {
			throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid game session.'});
		}
		game = await tx.gameSession.create({data: session, select: {id: true}});
	}

	const solve = await insertSolve(tx, rev, player.user_id, {
		...input,
		game_session_id: game.id,
		match_id: match.id,
		match_participant_id: player.id,
	});
	await tx.matchParticipant.update({where: {id: player.id}, data: {solve_started_at: null}});
	if (change.refreshLastSolveAt) {
		await tx.userAccount.update({
			where: {id: player.user_id},
			data: {last_solve_at: new Date(change.receivedAt)},
		});
	}
	return solve;
}

function penaltyFields(match: FullMatch, player: FullMatchParticipant, change: MatchPenalty) {
	const last = player.solves.at(-1);
	if (
		match.match_session.rated ||
		!last ||
		last.id !== change.solveId ||
		last.dnf ||
		last.plus_two ||
		last.raw_time == null
	) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'This solve cannot be penalized.'});
	}
	const dnf = change.penalty === 'dnf';
	return {dnf, plus_two: !dnf, time: dnf ? -1 : last.raw_time + 2};
}

function applyMatchPenalty(
	tx: Prisma.TransactionClient,
	rev: number,
	match: FullMatch,
	player: FullMatchParticipant,
	change: MatchPenalty,
) {
	return tx.solve.update({
		where: {
			id: change.solveId,
			user_id: player.user_id,
			match_id: match.id,
			match_participant_id: player.id,
		},
		data: {...penaltyFields(match, player, change), rev},
	});
}

async function activePlayer(tx: Prisma.TransactionClient, matchId: string, userId: string) {
	const match = await lockActiveMatch(tx, matchId, userId);
	const player = match?.participants.find((p) => p.user_id === userId);
	if (!match || !player || player.won || player.lost || player.resigned || player.forfeited) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'This match is not active.'});
	}
	return {match, player};
}

async function scoreSolve(
	tx: Prisma.TransactionClient,
	match: FullMatch,
	player: FullMatchParticipant,
	change: RoundSolve | MatchPenalty,
	solve: MatchSolve,
) {
	const index = change.kind === 'create' ? player.solves.length : player.solves.length - 1;
	player.solves[index] = solve;
	if (!(await saveStandings(tx, match, 'SCORE'))) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'This match is not active.'});
	}
}

export async function writeGuestSolve(
	matchId: string,
	guestId: string,
	change: RoundSolve | MatchPenalty,
) {
	const result = await getPrisma().$transaction(async (tx) => {
		const {match, player} = await activePlayer(tx, matchId, guestId);
		if (!allowsGuests(match.match_session)) throw new TRPCError({code: 'FORBIDDEN'});
		let solve;
		if (change.kind === 'create') {
			const input = validateMatchSolve(match, player, change);
			solve = await tx.guestMatchSolve.create({
				data: {
					participant_id: player.id,
					round: change.round,
					time: input.time,
					raw_time: input.raw_time,
					dnf: !!input.dnf,
					plus_two: !!input.plus_two,
					scramble: input.scramble ?? '',
				},
			});
			await tx.matchParticipant.update({
				where: {id: player.id},
				data: {solve_started_at: null},
			});
		} else {
			solve = await tx.guestMatchSolve.update({
				where: {id: change.solveId, participant_id: player.id},
				data: penaltyFields(match, player, change),
			});
		}
		const summary = guestSolveSummary(
			solve,
			guestId,
			match.match_session.game_options.event_type,
		);
		await scoreSolve(tx, match, player, change, summary);
		return {solve, user: player.user, rated: false};
	});
	await publishSolve(matchId, change, result);
}

export async function writeMatchSolve(
	matchId: string,
	userId: string,
	change: NewMatchSolve | MatchPenalty,
) {
	const result = await withSyncRev(userId, async (tx, rev) => {
		const {match, player} = await activePlayer(tx, matchId, userId);

		let solve;
		if (change.kind === 'create') {
			let input = validateMatchSolve(match, player, change);
			if (match.match_session.rated) {
				try {
					input = validateRatedSolve(match, player, input, change);
				} catch (error) {
					const startedAt = player.solve_started_at?.getTime();
					if (startedAt && change.receivedAt - startedAt < MAX_SOLVE_TIME_MS) {
						await tx.matchParticipant.update({
							where: {id: player.id},
							data: {solve_started_at: null},
						});
					}
					return {error};
				}
			}
			solve = await createMatchSolve(tx, rev, match, player, input, change);
		} else {
			solve = await applyMatchPenalty(tx, rev, match, player, change);
		}

		await scoreSolve(tx, match, player, change, {
			...solve,
			event_type: solve.event_type ?? '',
			scramble: solve.scramble ?? '',
			ended_at: solve.ended_at === null ? null : Number(solve.ended_at),
		});
		return {solve, user: player.user, rated: match.match_session.rated};
	});

	if ('error' in result) throw result.error;

	await publishSolve(matchId, change, result);
	return result.solve;
}

async function publishSolve(
	matchId: string,
	change: RoundSolve | MatchPenalty,
	result: {user: FullMatchParticipant['user']; rated: boolean | null; solve: {time: number}},
) {
	if (getSocketIO()) {
		try {
			if (!result.rated) {
				const event =
					change.kind === 'create' ? 'opponentSolveSaved' : 'opponentSolveUpdated';
				emitMatchUpdate(event, {id: matchId}, result.user, {time: result.solve.time});
			}
			await sendMatchUpdateById(matchId);
		} catch (error) {
			logger.warn('Could not publish saved round', {error, matchId});
		}
	}
}
