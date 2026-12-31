import type {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {getChallengeScramble} from '@/server/services/demo-scrambles';
import {decodeSmartTurns} from '@/shared/smart_turns';
import {smartCubePuzzleFromName} from '@/util/smart-cube/puzzle';
import {TRPCError} from '@trpc/server';
import Cube from 'cubejs';

const DAY_MS = 86_400_000;
const PREP_MS = 120_000;
const DELIVERY_TOLERANCE_MS = 5_000;

function today() {
	return new Date().setUTCHours(0, 0, 0, 0);
}

function currentDay(day: number) {
	if (day !== today()) {
		throw new TRPCError({code: 'CONFLICT', message: 'A new daily scramble is available.'});
	}
	return new Date(day);
}

function unavailable(): never {
	throw new TRPCError({code: 'CONFLICT', message: 'This attempt is no longer available.'});
}

async function requireDailyCube(userId: string, deviceId: string) {
	const device = await getPrisma().smartDevice.findUnique({
		where: {id: deviceId, user_id: userId},
		select: {internal_name: true},
	});
	if (!device || smartCubePuzzleFromName(device.internal_name) !== '333') {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'Connect a 3×3 smart cube to play.'});
	}
}

export async function getDaily(userId: string) {
	const day = today();
	const attempt = await getPrisma().dailyAttempt.findUnique({
		where: {user_id_day: {user_id: userId, day: new Date(day)}},
		include: {daily: true},
	});
	const resetsAt = day + DAY_MS;
	return {
		day,
		now: Date.now(),
		resetsAt,
		attempt: attempt && {
			scramble: attempt.daily.scramble,
			startBy: Math.min(attempt.revealed_at.getTime() + PREP_MS, resetsAt),
			started: !!attempt.started_at,
			timeMs: attempt.time_ms,
			hasTurns: !!attempt.smart_turns,
			plusTwo: attempt.plus_two,
			submitted: attempt.submitted,
		},
	};
}

export async function revealDaily(userId: string, date: number, deviceId: string) {
	const day = currentDay(date);
	await requireDailyCube(userId, deviceId);
	const db = getPrisma();
	if (!(await db.dailyScramble.findUnique({where: {day}}))) {
		const scramble = await getChallengeScramble('333');
		if (!scramble) {
			throw new TRPCError({
				code: 'INTERNAL_SERVER_ERROR',
				message: 'Could not prepare the scramble. Please try again.',
			});
		}
		await db.dailyScramble.createMany({data: [{day, scramble}], skipDuplicates: true});
	}
	await db.dailyAttempt.createMany({
		data: [{user_id: userId, day: currentDay(date)}],
		skipDuplicates: true,
	});
	return getDaily(userId);
}

export async function startDaily(userId: string, date: number, deviceId: string) {
	const day = currentDay(date);
	const started = new Date();
	await requireDailyCube(userId, deviceId);
	const result = await getPrisma().dailyAttempt.updateMany({
		where: {
			user_id: userId,
			day,
			started_at: null,
			revealed_at: {gte: new Date(started.getTime() - PREP_MS)},
		},
		data: {started_at: started, smart_device_id: deviceId},
	});
	if (!result.count) unavailable();
}

function replayDaily(scramble: string, encoded: string) {
	const turns = decodeSmartTurns(encoded);
	const cube = new Cube().move(scramble);
	for (const [index, {turn, completedAt}] of turns.entries()) {
		cube.move(turn);
		if (cube.isSolved()) return index === turns.length - 1 ? completedAt : 0;
	}
	return 0;
}

export async function finishDaily(
	userId: string,
	date: number,
	solution: {deviceId: string; turns: string} | null,
) {
	const day = currentDay(date);
	const now = Date.now();
	const attempts = getPrisma().dailyAttempt;
	const attempt = await attempts.findUnique({
		where: {user_id_day: {user_id: userId, day}},
		include: {daily: true},
	});
	if (!attempt?.started_at || attempt.time_ms !== null) unavailable();

	const elapsed = now - attempt.started_at.getTime();
	const ms =
		solution && solution.deviceId === attempt.smart_device_id
			? replayDaily(attempt.daily.scramble, solution.turns)
			: 0;
	const dnf = ms < 1000 || Math.abs(elapsed - ms) > DELIVERY_TOLERANCE_MS;
	const result = await attempts.updateMany({
		where: {user_id: userId, day, time_ms: null},
		data: {
			time_ms: dnf ? -1 : ms,
			smart_turns: dnf ? null : solution?.turns,
			submitted: dnf,
		},
	});
	if (!result.count) unavailable();
	return getDaily(userId);
}

export async function submitDaily(userId: string, date: number, penalty: '+2' | 'DNF' | null) {
	const day = currentDay(date);
	const result = await getPrisma().dailyAttempt.updateMany({
		where: {
			user_id: userId,
			day,
			time_ms: {gt: 0},
			smart_turns: {not: null},
			submitted: false,
			plus_two: penalty === '+2' ? false : undefined,
		},
		data: {
			submitted: true,
			time_ms: penalty === 'DNF' ? -1 : penalty === '+2' ? {increment: 2000} : undefined,
			plus_two: penalty === null ? undefined : penalty === '+2',
		},
	});
	if (!result.count) unavailable();
	return getDaily(userId);
}

export async function getDailyBoard(userId: string, date: number) {
	const current = today();
	if (date !== current && date !== current - DAY_MS) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'This leaderboard is unavailable.'});
	}
	const day = new Date(date);
	const attempts = getPrisma().dailyAttempt;
	const submitted = {
		day,
		submitted: true,
		user: {
			banned_forever: false,
			OR: [{banned_until: null}, {banned_until: {lt: new Date()}}],
		},
	} satisfies Prisma.DailyAttemptWhereInput;
	const ranked = {time_ms: {gt: 0}, smart_turns: {not: null}};
	const mine = await attempts.findFirst({
		where: {...submitted, user_id: userId, OR: [ranked, {time_ms: -1}]},
		select: {time_ms: true},
	});
	if (date === current && !mine) return null;

	const where = {...submitted, ...ranked};
	const [rows, total] = await Promise.all([
		attempts.findMany({
			where,
			orderBy: [{time_ms: 'asc'}, {user_id: 'asc'}],
			take: 25,
			select: {
				time_ms: true,
				plus_two: true,
				user: {
					select: {
						id: true,
						username: true,
						verified: true,
						profile: {select: {pfp_image: {select: {storage_path: true}}}},
					},
				},
			},
		}),
		attempts.count({where}),
	]);
	let rank = 0;
	const leaders = rows.map((row, index) => {
		if (row.time_ms !== rows[index - 1]?.time_ms) rank = index + 1;
		return {rank, timeMs: row.time_ms!, plusTwo: row.plus_two, user: row.user};
	});
	const myTime = mine?.time_ms && mine.time_ms > 0 ? mine.time_ms : undefined;
	const myRank = myTime
		? (leaders.find((row) => row.user.id === userId)?.rank ??
			1 + (await attempts.count({where: {...where, time_ms: {gt: 0, lt: myTime}}})))
		: null;
	return {total, leaders, myRank, myTime};
}
