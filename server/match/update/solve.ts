import {getSocketIO} from '@/server/match/init';
import {MAX_SOLVE_TIME_MS, RECONNECT_MS} from '@/server/match/update/player_activity';
import {emitMatchUpdate} from '@/server/match/update/send';
import {saveStandings, sendMatchUpdateById} from '@/server/match/update/standings';
import {lockActiveMatch} from '@/server/models/match';
import {insertSolve} from '@/server/models/solve';
import {withSyncRev} from '@/server/models/sync';
import {logger} from '@/server/services/logger';
import {getMatchSeed} from '@/shared/match/consts';
import {FullMatch, FullMatchParticipant} from '@/types/match';
import {SolveInput} from '@/types/solve';
import {generateScramble} from '@/util/scramble/generate';
import {TRPCError} from '@trpc/server';

const DEVICE_TOLERANCE_MS = 500;

function validateRatedSolve(match: FullMatch, player: FullMatchParticipant, input: SolveInput) {
	const {time, raw_time: raw, started_at: start, ended_at: end, dnf, plus_two: plusTwo} = input;
	const event = match.match_session.game_options.event_type;
	const round = player.solves.length;
	if (player.disconnected_at && Date.now() - player.disconnected_at.getTime() >= RECONNECT_MS) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'The time to reconnect has expired.'});
	}
	if (
		match.participants.length !== 2 ||
		match.participants.some((p) => p.solves.length < round)
	) {
		throw new TRPCError({
			code: 'BAD_REQUEST',
			message: 'Wait for the other player to finish this round.',
		});
	}
	if (
		input.event_type !== event ||
		!input.scramble ||
		input.scramble !== generateScramble(event, getMatchSeed(match.id, round))
	) {
		throw new TRPCError({
			code: 'BAD_REQUEST',
			message: 'This scramble does not match the current round.',
		});
	}
	if (
		raw == null ||
		!Number.isFinite(raw) ||
		raw <= 0 ||
		(event === '333' && raw < 1) ||
		raw * 1000 > MAX_SOLVE_TIME_MS
	) {
		throw new TRPCError({
			code: 'BAD_REQUEST',
			message: 'Rated 3×3 solves must take between 1 and 120 seconds.',
		});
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
	if (
		!player.solve_started_at ||
		!start ||
		!end ||
		start <= 0 ||
		end <= start ||
		Date.now() - player.solve_started_at.getTime() > MAX_SOLVE_TIME_MS + DEVICE_TOLERANCE_MS ||
		Math.abs(end - start - raw * 1000) > DEVICE_TOLERANCE_MS ||
		Date.now() - player.solve_started_at.getTime() + DEVICE_TOLERANCE_MS < raw * 1000
	) {
		throw new TRPCError({
			code: 'BAD_REQUEST',
			message: 'Use the timer to record a rated solve.',
		});
	}
	return expected;
}

export async function createMatchSolve(matchId: string, userId: string, input: SolveInput) {
	const result = await withSyncRev(userId, async (tx, rev) => {
		const match = await lockActiveMatch(tx, matchId, userId);
		const player = match?.participants.find((p) => p.user_id === userId);
		if (!match || !player || player.lost || player.resigned || player.forfeited) {
			throw new TRPCError({code: 'BAD_REQUEST', message: 'This match is not active.'});
		}
		if (input.id && player.solves.some((solve) => solve.id === input.id)) {
			throw new TRPCError({code: 'CONFLICT', message: 'This solve has already been saved.'});
		}
		const game =
			input.game_session_id &&
			(await tx.gameSession.findFirst({
				where: {id: input.game_session_id, user_id: userId, match_id: matchId},
				select: {game_type: true},
			}));
		if (
			!game ||
			game.game_type !== match.match_session.match_type ||
			input.session_id ||
			input.trainer_name ||
			input.training_session_id
		) {
			throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid game session.'});
		}

		const time = match.match_session.rated
			? validateRatedSolve(match, player, input)
			: input.time;
		const solve = await insertSolve(tx, rev, userId, {
			...input,
			time,
			match_participant_id: player.id,
		});
		await tx.matchParticipant.update({where: {id: player.id}, data: {solve_started_at: null}});
		player.solves.push({
			...solve,
			event_type: solve.event_type ?? '',
			scramble: solve.scramble ?? '',
			ended_at: Number(solve.ended_at),
		});
		if (!(await saveStandings(tx, match, 'SCORE'))) {
			throw new TRPCError({code: 'BAD_REQUEST', message: 'This match is not active.'});
		}
		return {solve, user: player.user, rated: match.match_session.rated};
	});

	if (getSocketIO()) {
		try {
			if (!result.rated) {
				emitMatchUpdate('opponentSolveSaved', {id: matchId}, result.user, {
					time: result.solve.time,
				});
			}
			await sendMatchUpdateById(matchId);
		} catch (error) {
			logger.warn('Could not publish saved round', {error, matchId});
		}
	}
	return result.solve;
}
