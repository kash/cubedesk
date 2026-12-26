import type {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {EloConst} from '@/server/match/pair/elo/calc_elo';

const ELO_COLUMN_PREFIX = 'elo_';
const GAMES_COLUMN_PREFIX = 'games_';

export interface UserEloForEventType {
	userId: string;
	elo: number;
	games: number;
}

async function createEloRating(tx: Prisma.TransactionClient, userId: string) {
	const profile = await tx.profile.findUnique({
		where: {user_id: userId},
		select: {id: true},
	});
	if (!profile) {
		throw new Error(`Cannot create ELO rating: user ${userId} or their profile not found`);
	}

	return tx.eloRating.create({
		data: {
			user_id: userId,
			profile_id: profile.id,
			elo_overall_rating: EloConst.ELO_STARTING_VALUE,
			elo_222_rating: EloConst.ELO_STARTING_VALUE,
			elo_333_rating: EloConst.ELO_STARTING_VALUE,
			elo_444_rating: EloConst.ELO_STARTING_VALUE,
		},
	});
}

export async function getUserEloRatingByEventType(
	userId: string,
	eventType: string,
): Promise<UserEloForEventType> {
	const rating = await getUserEloRating(getPrisma(), userId);
	const elo: number = rating[getEloRatingColumnNameFromEventType(eventType)];
	const games: number = rating[getGameCountColumnNameFromEventType(eventType)];

	return {
		userId,
		elo,
		games,
	};
}

async function getUserEloRating(tx: Prisma.TransactionClient, userId: string) {
	const rating = await tx.eloRating.findUnique({
		where: {
			user_id: userId,
		},
	});

	if (!rating) {
		return createEloRating(tx, userId);
	}

	return rating;
}

export function getEloRatingColumnNameFromEventType(eventType: string) {
	return `${ELO_COLUMN_PREFIX}${eventType}_rating`;
}

function getGameCountColumnNameFromEventType(eventType: string) {
	return `${GAMES_COLUMN_PREFIX}${eventType}_count`;
}

export async function incrementGameCountForEventType(
	tx: Prisma.TransactionClient,
	userId: string,
	eventType: string,
): Promise<UserEloForEventType> {
	await getUserEloRating(tx, userId);
	const column = getGameCountColumnNameFromEventType(eventType);

	const rating = await tx.eloRating.update({
		where: {
			user_id: userId,
		},
		data: {
			[column]: {
				increment: 1,
			},
		},
	});
	return {
		userId,
		games: rating[column],
		elo: rating[getEloRatingColumnNameFromEventType(eventType)],
	};
}

export function updateEloRating(
	tx: Prisma.TransactionClient,
	userId: string,
	eventType: string,
	value: number,
) {
	const column = getEloRatingColumnNameFromEventType(eventType);

	return tx.eloRating.update({
		where: {
			user_id: userId,
		},
		data: {
			[column]: value,
		},
	});
}
