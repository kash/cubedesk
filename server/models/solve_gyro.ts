import type {PrismaClient} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {logger} from '@/server/services/logger';
import {
	appendSmartGyro,
	decodeSmartGyro,
	MAX_SMART_GYRO_BASE64_LENGTH,
	smartGyroFromBase64,
	smartGyroToBase64,
} from '@/shared/smart_gyro';
import {z} from 'zod';

export const smartGyroInput = z.string().max(MAX_SMART_GYRO_BASE64_LENGTH).nullish();

function parseSmartGyro(encoded: string) {
	try {
		const data = smartGyroFromBase64(encoded);
		return decodeSmartGyro(data).length > 1 ? data : null;
	} catch {
		return null;
	}
}

export async function saveSolveGyro(
	db: PrismaClient,
	solve: {id: string; is_smart_cube: boolean},
	encoded: string | null | undefined,
) {
	const data = encoded && solve.is_smart_cube ? parseSmartGyro(encoded) : null;
	if (!data) return;
	try {
		await db.solveGyro.createMany({data: [{solve_id: solve.id, data}], skipDuplicates: true});
	} catch (error) {
		logger.warn('Could not save smart cube gyro data', {solveId: solve.id, error});
	}
}

export async function getSolveGyro(solveId: string, userId: string) {
	const gyro = await getPrisma().solveGyro.findFirst({
		where: {solve_id: solveId, solve: {user_id: userId}},
		select: {data: true},
	});
	return gyro ? smartGyroToBase64(gyro.data) : null;
}

export async function appendSolveGyro(solveId: string, userId: string, encoded: string) {
	const db = getPrisma();
	const where = {solve_id: solveId, solve: {user_id: userId, is_smart_cube: true}};
	const stored = await db.solveGyro.findFirst({
		where,
		select: {data: true, solve: {select: {raw_time: true}}},
	});
	if (!stored || stored.solve.raw_time == null) return;
	let tail;
	try {
		tail = decodeSmartGyro(smartGyroFromBase64(encoded));
	} catch {
		return;
	}
	const data = appendSmartGyro(stored.data, tail, Math.round(stored.solve.raw_time * 1000));
	if (data) await db.solveGyro.updateMany({where: {...where, data: stored.data}, data: {data}});
}
