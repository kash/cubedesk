import type {Solve} from '@/generated/prisma/client';
import {getAverage} from '@/db/solves/stats/solves/average/get-average';
import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {generateUUID} from '@/shared/code';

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

export function deleteTopAverage(eventType, user) {
	return getPrisma().topAverage.deleteMany({
		where: {
			user_id: user.id,
			event_type: eventType,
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

export function submitTopAverage(user: {id: string}, solves: Array<Pick<Solve, 'id' | 'time' | 'event_type'>>) {
	const avg = getAverage(solves);

	const data = {
		user_id: user.id,
		time: avg,
		event_type: solves[0].event_type,
	};

	for (let i = 0; i < solves.length; i += 1) {
		data[`solve_${i + 1}_id`] = solves[i].id;
	}

	return getPrisma().topAverage.create({
		data: data as Prisma.TopAverageUncheckedCreateInput,
	});
}

export function getUserTopSolves(user) {
	return getPrisma().topSolve.findMany({
		where: {
			user_id: user.id,
		},
		orderBy: {
			time: 'asc',
		},
		include: topSolveInclude,
	});
}

const topSolveInclude = {
	solve: true,
};

const topAverageInclude = {
	solve_1: true,
	solve_2: true,
	solve_3: true,
	solve_4: true,
	solve_5: true,
};

export function getUserTopAverages(user) {
	return getPrisma().topAverage.findMany({
		where: {
			user_id: user.id,
		},
		orderBy: {
			time: 'asc',
		},
		include: topAverageInclude,
	});
}
