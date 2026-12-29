import type {Prisma, PrismaClient} from '@/generated/prisma/client';
import {getAverage} from '@/db/solves/stats/solves/average/get-average';
import {getPrisma} from '@/server/database';
import {solveSummarySelect} from '@/server/models/solve';
import {generateUUID} from '@/shared/code';
import {TRPCError} from '@trpc/server';

export async function deleteAllPublishedSolves(user) {
	return Promise.all([deleteAllTopSolves(user), deleteAllTopAverages(user)]);
}

export function deleteTopSolve(eventType, user) {
	return getPrisma().topSolve.deleteMany({
		where: {
			user_id: user.id,
			event_type: eventType,
		},
	});
}

function deleteAllTopSolves(user) {
	return getPrisma().topSolve.deleteMany({
		where: {
			user_id: user.id,
		},
	});
}

function deleteAllTopAverages(user) {
	return getPrisma().topAverage.deleteMany({
		where: {
			user_id: user.id,
		},
	});
}

export function deleteTopSolveById(id) {
	return getPrisma().topSolve.delete({
		where: {
			id,
		},
	});
}

export function deleteTopAverageById(id) {
	return getPrisma().topAverage.delete({
		where: {
			id,
		},
	});
}

export function submitTopSolve(user, solve) {
	return getPrisma().topSolve.create({
		data: {
			id: generateUUID(),
			user_id: user.id,
			time: solve.time,
			solve_id: solve.id,
			event_type: solve.event_type,
		},
	});
}

export async function submitTopAverage(db: PrismaClient, userId: string, solveIds: string[]) {
	const solves = await db.solve.findMany({
		where: {
			id: {in: solveIds},
			user_id: userId,
			from_timer: true,
			bulk: false,
			match_id: null,
			match_participant_id: null,
		},
		select: {event_type: true, time: true, dnf: true},
	});

	if (
		solves.length !== solveIds.length ||
		solves.some(({time, dnf}) => !Number.isFinite(time) || (dnf ? time !== -1 : time <= 0))
	) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid timer solves'});
	}

	const eventType = solves[0].event_type;
	if (!eventType?.trim() || solves.some((solve) => solve.event_type !== eventType)) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'Solves must be from the same event'});
	}

	const time = getAverage(solves);
	if (!Number.isFinite(time) || time <= 0) {
		throw new TRPCError({code: 'BAD_REQUEST', message: 'Invalid average of five'});
	}

	const entry = {user_id: userId, event_type: eventType};
	const [, average] = await db.$transaction([
		db.topAverage.deleteMany({where: entry}),
		db.topAverage.create({
			data: {
				...entry,
				time,
				solve_1_id: solveIds[0],
				solve_2_id: solveIds[1],
				solve_3_id: solveIds[2],
				solve_4_id: solveIds[3],
				solve_5_id: solveIds[4],
			},
		}),
	]);
	return average;
}

export function getUserTopSolves(user) {
	return getPrisma().topSolve.findMany({
		where: {
			user_id: user.id,
		},
		orderBy: {
			time: 'asc',
		},
		select: topSolveSelect,
	});
}

const publishedSolve = {select: {...solveSummarySelect, started_at: true}} as const;

const recordSelect = {
	id: true,
	time: true,
	event_type: true,
	created_at: true,
} as const;

export const topSolveSelect = {
	...recordSelect,
	solve: publishedSolve,
} satisfies Prisma.TopSolveSelect;

export const topAverageSelect = {
	...recordSelect,
	solve_1: publishedSolve,
	solve_2: publishedSolve,
	solve_3: publishedSolve,
	solve_4: publishedSolve,
	solve_5: publishedSolve,
} satisfies Prisma.TopAverageSelect;

export function getUserTopAverages(user) {
	return getPrisma().topAverage.findMany({
		where: {
			user_id: user.id,
		},
		orderBy: {
			time: 'asc',
		},
		select: topAverageSelect,
	});
}
