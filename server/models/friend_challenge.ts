import type {FriendChallenge, Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {getChallengeScramble} from '@/server/services/demo-scrambles';
import {EVENT_TYPES, EventType} from '@/util/cubes/event_types';
import {TRPCError} from '@trpc/server';

export type ChallengePlayer = {userId: string} | {guest: string};

const scoreboard = {
	omit: {scrambles: true},
	include: {
		host: {select: {username: true}},
		friend: {select: {username: true}},
	},
} as const;

type Scores = Omit<FriendChallenge, 'scrambles'>;
type ChallengeWithNames = Prisma.FriendChallengeGetPayload<typeof scoreboard>;

function membership(player: ChallengePlayer) {
	return 'userId' in player
		? {OR: [{host_id: player.userId}, {friend_id: player.userId}]}
		: {OR: [{host_guest: player.guest}, {friend_guest: player.guest}]};
}

function role(race: Scores, player: ChallengePlayer | null) {
	if (!player) return null;
	if ('userId' in player) {
		if (race.host_id === player.userId) return 'host';
		if (race.friend_id === player.userId) return 'friend';
	} else {
		if (race.host_guest === player.guest) return 'host';
		if (race.friend_guest === player.guest) return 'friend';
	}
	return null;
}

function hasFriend(race: Scores) {
	return !!(race.friend_id || race.friend_guest);
}

function progress(race: Scores, host: boolean) {
	const mine = host ? race.host_times : race.friend_times;
	const theirs = host ? race.friend_times : race.host_times;
	let myWins = 0;
	let theirWins = 0;
	let limit = 2 * race.target - 1;
	const rounds: {mine: number; theirs: number | null; won: boolean | null}[] = [];

	for (const [index, time] of mine.entries()) {
		const other = theirs[index] ?? null;
		let won: boolean | null = null;
		if (other !== null) {
			if (time === other) {
				limit++;
			} else {
				won = other === -1 || (time !== -1 && time < other);
				if (won) myWins++;
				else theirWins++;
			}
		}
		rounds.push({mine: time, theirs: other, won});
		if (myWins === race.target || theirWins === race.target) break;
	}

	const finished = myWins === race.target || theirWins === race.target;
	return {
		myWins,
		theirWins,
		rounds,
		limit,
		finished,
		canSolve: !finished && mine.length < limit,
		opponentReady: theirs.length > mine.length,
	};
}

function participantView(race: ChallengeWithNames, host: boolean) {
	return {
		id: race.id,
		event: race.event_type,
		target: race.target,
		opponent: hasFriend(race) ? ((host ? race.friend : race.host)?.username ?? 'Guest') : null,
		...progress(race, host),
	};
}

export function createChallenge(userId: string, event: string, target: number) {
	return getPrisma().friendChallenge.create({
		data: {
			event_type: event,
			target,
			host_id: userId,
			created_at: new Date(),
		},
		select: {id: true},
	});
}

export async function recentChallenges(userId: string) {
	const races = await getPrisma().friendChallenge.findMany({
		where: membership({userId}),
		orderBy: {updated_at: 'desc'},
		take: 5,
		...scoreboard,
	});
	return races.map((race) => {
		const {id, event, target, opponent, finished, myWins, theirWins} = participantView(
			race,
			race.host_id === userId,
		);
		return {id, event, target, opponent, finished, myWins, theirWins};
	});
}

export async function getChallenge(id: string, player: ChallengePlayer | null) {
	const race = await getPrisma().friendChallenge.findUnique({where: {id}, ...scoreboard});
	if (!race) throw new TRPCError({code: 'NOT_FOUND', message: 'Challenge not found.'});
	const side = role(race, player);
	if (side) {
		return {state: 'playing' as const, ...participantView(race, side === 'host')};
	}
	const format = {event: race.event_type, target: race.target};
	if (hasFriend(race)) return {state: 'full' as const, ...format};
	if (!race.opened_at) {
		await getPrisma()
			.$executeRaw`UPDATE friend_challenge SET opened_at = ${new Date()} WHERE id = ${id} AND opened_at IS NULL`;
	}
	return {state: 'open' as const, ...format, host: race.host?.username ?? 'A guest'};
}

export async function joinChallenge(id: string, player: ChallengePlayer) {
	const view = await getChallenge(id, player);
	if (view.state === 'playing') return view;
	const result = await getPrisma().friendChallenge.updateMany({
		where: {id, friend_id: null, friend_guest: null},
		data: {
			joined_at: new Date(),
			...('userId' in player ? {friend_id: player.userId} : {friend_guest: player.guest}),
		},
	});
	if (!result.count) {
		throw new TRPCError({code: 'CONFLICT', message: 'This challenge already has two players.'});
	}
	return getChallenge(id, player);
}

function checkRound(
	race: FriendChallenge | null | undefined,
	player: ChallengePlayer,
	index: number,
) {
	const side = race && role(race, player);
	if (!side) throw new TRPCError({code: 'FORBIDDEN', message: 'Join this challenge first.'});
	const host = side === 'host';
	const {canSolve, rounds} = progress(race, host);
	if (!canSolve || rounds.length !== index) {
		throw new TRPCError({code: 'CONFLICT', message: 'This round is no longer available.'});
	}
	return {race, host};
}

export async function startChallengeRound(id: string, player: ChallengePlayer, index: number) {
	const challenges = getPrisma().friendChallenge;
	const where = {id, ...membership(player)};
	const {race} = checkRound(await challenges.findUnique({where}), player, index);
	if (race.scrambles[index]) return race.scrambles[index];

	const event: EventType = EVENT_TYPES[race.event_type];
	const scramble = await getChallengeScramble(event.scramble);
	if (!scramble) {
		throw new TRPCError({
			code: 'INTERNAL_SERVER_ERROR',
			message: 'Could not generate a scramble. Please try again.',
		});
	}
	const result = await challenges.updateMany({
		where: {...where, scrambles: {equals: race.scrambles}},
		data: {scrambles: {push: scramble}},
	});
	if (result.count) return scramble;
	const current = await challenges.findUniqueOrThrow({where});
	return current.scrambles[index];
}

export async function submitChallengeRound(
	id: string,
	player: ChallengePlayer,
	index: number,
	time: number,
) {
	return getPrisma().$transaction(async (tx) => {
		const [race] = await tx.friendChallenge.updateManyAndReturn({
			where: {id, ...membership(player)},
			data: {updated_at: new Date()},
		});
		const {host} = checkRound(race, player, index);
		if (!race.scrambles[index]) {
			throw new TRPCError({code: 'BAD_REQUEST', message: 'Start this round first.'});
		}
		const updated = await tx.friendChallenge.update({
			where: {id},
			data: host ? {host_times: {push: time}} : {friend_times: {push: time}},
			...scoreboard,
		});
		const view = participantView(updated, host);
		if (view.finished) {
			await tx.friendChallenge.update({
				where: {id},
				data: {completed_at: new Date()},
				select: {id: true},
			});
		}
		return {state: 'playing' as const, ...view};
	});
}
