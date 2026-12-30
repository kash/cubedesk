import type {MatchEndReason} from '@/generated/prisma/client';
import {Prisma} from '@/generated/prisma/client';
import {getPrisma} from '@/server/database';
import {getRedisPubClient, RedisNamespace} from '@/server/services/redis';
import {classifyMargin, getRoundWinner} from '@/shared/match/round';

const DAY = 86_400_000;
const dayNumber = (date: Date) => Math.floor(date.getTime() / DAY);
const asDate = (day: number) => new Date(day * DAY);
const label = (day: number) => asDate(day).toISOString().slice(0, 10);

interface Game {
	id: string;
	session: string;
	started: Date;
	ended: boolean;
	rated: boolean;
	players: string[];
	reason: MatchEndReason | 'FORFEIT' | 'UNKNOWN' | null;
	legacy: boolean;
	requested: boolean;
	accepted: boolean;
}

interface RoundStats {
	submitted: boolean;
	rounds: number;
	high: number;
	low: number;
	timed: number;
	close: number;
	decisive: number;
}

type GameResult = Game & RoundStats;
type Solve = {match_id: string; user_id: string; time: number; dnf: boolean};

async function read<T>(sql: Prisma.Sql) {
	return getPrisma().$transaction(
		async (tx) => {
			await tx.$executeRaw`SET TRANSACTION READ ONLY`;
			await tx.$executeRaw`SET LOCAL statement_timeout = '15s'`;
			await tx.$executeRaw`SET LOCAL max_parallel_workers_per_gather = 0`;
			return tx.$queryRaw<T[]>(sql);
		},
		{timeout: 20_000},
	);
}

function summarize(game: Game, solves: Solve[]): RoundStats {
	const players = game.players.map((id) => ({solves: solves.filter((s) => s.user_id === id)}));
	const rounds = Math.min(players[0].solves.length, players[1].solves.length);
	let timed = 0;
	let close = 0;
	let decisive = 0;
	const score = [0, 0];
	for (let i = 0; i < rounds; i++) {
		const winner = getRoundWinner(players, i);
		if (winner) score[winner === players[0] ? 0 : 1]++;
		const a = players[0].solves[i];
		const b = players[1].solves[i];
		if (a.dnf || b.dnf) continue;
		timed++;
		if (!winner) continue;
		const margin = classifyMargin(a.time, b.time);
		if (margin.close) close++;
		if (margin.decisive) decisive++;
	}
	return {
		submitted: players.some((p) => p.solves.length > 0),
		rounds,
		high: Math.max(...score),
		low: Math.min(...score),
		timed,
		close,
		decisive,
	};
}

async function addRounds(games: Game[], today: number) {
	const redis = getRedisPubClient();
	const days = Array.from(Map.groupBy(games, (g) => dayNumber(g.started)));
	if (!days.length) return [];
	const keys = days.map(([day]) => `{${RedisNamespace.ADMIN_METRICS}#rounds-v2}:${day}`);
	const cached = await redis.mget(...keys);
	const results: GameResult[] = [];
	for (const [i, [day, matches]] of days.entries()) {
		const stats: Record<string, RoundStats> = cached[i] ? JSON.parse(cached[i]) : {};
		const missing = matches.filter((game) => !stats[game.id]);
		for (let j = 0; j < missing.length; j += 200) {
			const batch = missing.slice(j, j + 200);
			const rows = await read<Solve>(Prisma.sql`
				SELECT match_id, user_id, time, dnf FROM (
					SELECT match_id, user_id, time, dnf, created_at, id FROM solve
					WHERE match_id IS NOT NULL AND match_id = ANY(${batch.map((g) => g.id)})
					UNION ALL
					SELECT p.match_id, p.guest_id, s.time, s.dnf, s.created_at, s.id
					FROM guest_match_solve s JOIN match_participant p ON p.id = s.participant_id
					WHERE p.match_id = ANY(${batch.map((g) => g.id)})
				) AS rounds ORDER BY created_at, id`);
			const grouped = Map.groupBy(rows, (row) => row.match_id);
			for (const game of batch) stats[game.id] = summarize(game, grouped.get(game.id) ?? []);
		}
		if (missing.length && (day < today - 1 || matches.every((g) => g.ended))) {
			await redis.set(keys[i], JSON.stringify(stats), 'EX', 125 * 86400);
		}
		for (const match of matches) results.push({...match, ...stats[match.id]});
	}
	return results;
}

async function getGames(today: number, cutoff: Date) {
	const start = asDate(today - 120);
	const games = await read<Game>(Prisma.sql`
		SELECT m.id, m.match_session_id AS session, m.started_at AS started,
			m.ended_at IS NOT NULL AS ended, ms.rated IS TRUE AS rated,
			array_agg(COALESCE(p.user_id, p.guest_id)) AS players, m.end_reason IS NULL AND m.ended_at IS NOT NULL AS legacy,
			COALESCE(m.end_reason::text, CASE
				WHEN m.ended_at IS NULL THEN NULL WHEN m.aborted THEN 'ABORT'
				WHEN bool_or(p.resigned) THEN 'RESIGNATION' WHEN bool_or(p.forfeited) THEN 'FORFEIT'
				WHEN m.winner_id IS NOT NULL THEN 'SCORE' ELSE 'UNKNOWN' END) AS reason,
			m.rematch_requested_at IS NOT NULL OR m.rematch_accepted_at IS NOT NULL AS requested,
			m.rematch_accepted_at IS NOT NULL AS accepted
		FROM match m JOIN match_session ms ON ms.id = m.match_session_id
		JOIN match_participant p ON p.match_id = m.id
		WHERE m.started_at >= ${start} AND m.started_at < ${cutoff}
			AND ms.match_type = 'HEAD_TO_HEAD' AND ms.max_players = 2
		GROUP BY m.id, ms.rated HAVING count(*) = 2 ORDER BY m.started_at`);
	const users = [...new Set(games.flatMap((g) => g.players))];
	const previous = users.length
		? await read<{user_id: string; rated: boolean}>(Prisma.sql`
		SELECT DISTINCT p.user_id, ms.rated IS TRUE AS rated
		FROM match_participant p JOIN match m ON m.id = p.match_id
		JOIN match_session ms ON ms.id = m.match_session_id
		WHERE p.user_id = ANY(${users}) AND m.started_at < ${start}
			AND ms.match_type = 'HEAD_TO_HEAD' AND ms.max_players = 2`)
		: [];
	const recent = games.filter((g) => dayNumber(g.started) >= today - 90);
	return {games: await addRounds(recent, today), previous, starts: games};
}

function hourlySlot(date: Date) {
	return ((date.getUTCDay() + 6) % 7) * 24 + date.getUTCHours();
}

function activity(games: GameResult[], first: Map<string, number>, today: number) {
	const played = new Map<string, Set<number>>();
	for (const game of games) {
		const day = dayNumber(game.started);
		if (!game.rounds) continue;
		for (const id of game.players) {
			if (!played.has(id)) played.set(id, new Set());
			played.get(id)!.add(day);
		}
	}
	return (span: number) => {
		const from = today - span + 1;
		const matches = games.filter((g) => dayNumber(g.started) >= from);
		const grouped = Map.groupBy(matches, (g) => dayNumber(g.started));
		const days = Array.from({length: span}, (_, i) => {
			const list = grouped.get(from + i) ?? [];
			const active = new Set(list.filter((g) => g.rounds).flatMap((g) => g.players));
			return {
				date: label(from + i),
				players: active.size,
				returning: [...active].filter((id) => first.get(id)! < from + i).length,
				starts: list.length,
				paired: list.filter((g) => g.rounds).length,
				finished: list.filter((g) => g.reason === 'SCORE').length,
			};
		});
		const hourly = Array<number>(168).fill(0);
		for (const game of matches) hourly[hourlySlot(game.started)]++;
		const sessions = Map.groupBy(matches, (g) => g.session);
		const scored = matches.filter((g) => g.reason === 'SCORE');
		const endReasons = Map.groupBy(matches, (g) => g.reason);
		const count = (reason: Game['reason']) => endReasons.get(reason)?.length ?? 0;
		const retention = [1, 7, 30].map((age) => {
			let eligible = 0;
			let returned = 0;
			for (const [id, start] of first) {
				const target = start + age;
				if (target < today - span || target >= today) continue;
				eligible++;
				if (played.get(id)?.has(target)) returned++;
			}
			return {age, eligible, returned};
		});
		const starters = new Set(matches.flatMap((g) => g.players));
		const players = [...starters]
			.map((id) => ({
				id,
				days: [...(played.get(id) ?? [])].filter((day) => day >= from).length,
			}))
			.filter((p) => p.days);
		return {
			days,
			hourly,
			retention,
			starts: matches.length,
			starters: starters.size,
			players: players.length,
			repeat: players.filter((p) => p.days >= 2).length,
			newPlayers: players.filter((p) => first.get(p.id)! >= from).length,
			paired: matches.filter((g) => g.rounds).length,
			noSolves: matches.filter((g) => !g.submitted).length,
			oneSided: matches.filter((g) => g.submitted && !g.rounds).length,
			scored: scored.length,
			ended: matches.length - count(null),
			resigned: count('RESIGNATION'),
			disconnected: count('DISCONNECT'),
			inactive: count('INACTIVITY'),
			timedOut: count('SOLVE_TIMEOUT'),
			aborted: count('ABORT'),
			empty: count('EMPTY_ROOM'),
			forfeited: count('FORFEIT'),
			other: count('UNKNOWN') + count('EXPIRED') + count('ACCOUNT_DELETED'),
			legacy: matches.filter((g) => g.legacy).length,
			sweeps: scored.filter((g) => g.high > 0 && g.low === 0).length,
			deciders: scored.filter((g) => g.high - g.low === 1 && g.low > 0).length,
			timed: matches.reduce((n, g) => n + g.timed, 0),
			close: matches.reduce((n, g) => n + g.close, 0),
			decisive: matches.reduce((n, g) => n + g.decisive, 0),
			requested: matches.filter((g) => g.requested).length,
			accepted: matches.filter((g) => g.accepted).length,
			sessions: sessions.size,
			replayed: [...sessions.values()].filter((list) => list.length > 1).length,
		};
	};
}

interface Search {
	user_id: string;
	created_at: Date;
	match_id: string | null;
	outcome: string;
	ready: boolean;
	wait: number | null;
	duration: number;
}

function percentile(sorted: number[], p: number) {
	return sorted.length ? sorted[Math.ceil(p * sorted.length) - 1] : null;
}

function matchmaking(
	visits: {day: Date; user_id: string}[],
	searches: Search[],
	played: Set<string>,
) {
	const visitors = new Map<string, number>();
	for (const v of visits)
		visitors.set(v.user_id, Math.min(visitors.get(v.user_id) ?? Infinity, dayNumber(v.day)));
	const linked = searches.filter(
		(s) => (visitors.get(s.user_id) ?? Infinity) <= dayNumber(s.created_at),
	);
	const unique = (rows: Search[]) => new Set(rows.map((s) => s.user_id)).size;
	const started = (row: Search) => row.outcome === 'started';
	const offered = (row: Search) => row.wait !== null;
	const waits = (rows: Search[]) =>
		rows.flatMap((s) => (s.wait === null ? [] : [s.wait])).sort((a, b) => a - b);
	const allWaits = waits(searches);
	const slots = Map.groupBy(searches, (s) => hourlySlot(s.created_at));
	const outcomes = Map.groupBy(searches, (s) => s.outcome);
	const count = (reason: string) => outcomes.get(reason)?.length ?? 0;
	const cancelled = outcomes.get('cancelled') ?? [];
	return {
		funnel: {
			visitors: visitors.size,
			joined: unique(linked),
			offered: unique(linked.filter(offered)),
			ready: unique(linked.filter((s) => s.ready)),
			started: unique(linked.filter(started)),
			played: unique(linked.filter((s) => s.match_id && played.has(s.match_id))),
		},
		hours: Array.from({length: 168}, (_, i) => {
			const rows = slots.get(i) ?? [];
			const times = waits(rows);
			return {
				joins: rows.length,
				offers: times.length,
				starts: rows.filter(started).length,
				wait: percentile(times, 0.5),
			};
		}),
		joins: searches.length,
		offered: allWaits.length,
		ready: searches.filter((s) => s.ready).length,
		started: count('started'),
		cancelled: cancelled.length,
		expired: count('expired'),
		timeout: count('timeout'),
		disconnected: count('disconnected'),
		replaced: count('replaced'),
		opponentLeft: count('opponentLeft'),
		failed: count('failed'),
		median: percentile(allWaits, 0.5),
		p90: percentile(allWaits, 0.9),
		cancelAfter: percentile(
			cancelled.map((s) => s.duration).sort((a, b) => a - b),
			0.5,
		),
	};
}

export async function buildDuelMetrics(cutoff = new Date()) {
	const today = dayNumber(cutoff);
	const start = asDate(today - 89);
	const {games, previous, starts} = await getGames(today, cutoff);
	function mode(rated: boolean) {
		const first = new Map<string, number>();
		for (const row of previous) if (row.rated === rated) first.set(row.user_id, -Infinity);
		for (const game of starts) {
			if (game.rated !== rated) continue;
			for (const id of game.players)
				if (!first.has(id)) first.set(id, dayNumber(game.started));
		}
		return activity(
			games.filter((g) => g.rated === rated),
			first,
			today,
		);
	}
	const ranked = mode(true);
	const custom = mode(false);
	const played = new Set(games.filter((g) => g.rounds && g.rated).map((g) => g.id));
	const [tracking] = await read<{since: Date | null}>(
		Prisma.sql`SELECT min(day) AS since FROM play_visit`,
	);
	const visits = await read<{day: Date; user_id: string}>(Prisma.sql`
		SELECT day,user_id FROM play_visit WHERE day >= ${start} AND day <= ${cutoff}`);
	const searches = await read<Search>(Prisma.sql`
		SELECT user_id,created_at,outcome,match_id,ready,
		  extract(epoch FROM offered_at-created_at)::float8 AS wait,
		  extract(epoch FROM ended_at-created_at)::float8 AS duration
		FROM match_search WHERE created_at >= ${start} AND ended_at < ${cutoff}`);
	const invites = await read<{
		created_at: Date;
		opened: boolean;
		joined: boolean;
		completed: boolean;
		guest: boolean;
	}>(Prisma.sql`
		SELECT created_at,opened_at IS NOT NULL AS opened, joined_at IS NOT NULL AS joined,
			completed_at IS NOT NULL AS completed, friend_guest IS NOT NULL AS guest
		FROM friend_challenge WHERE created_at >= ${start} AND created_at < ${cutoff}`);
	const rooms = await read<{created_at: Date; started: boolean}>(Prisma.sql`
		SELECT s.created_at, EXISTS (SELECT 1 FROM match m WHERE m.match_session_id=s.id AND m.started_at < ${cutoff}) AS started
		FROM match_session s WHERE s.created_at >= ${start} AND s.created_at < ${cutoff}
		AND s.custom_match AND s.match_type='HEAD_TO_HEAD' AND s.max_players=2`);
	function window(span: number) {
		const from = asDate(today - span + 1);
		const created = invites.filter((c) => c.created_at >= from);
		const customRooms = rooms.filter((r) => r.created_at >= from);
		return {
			span,
			ranked: ranked(span),
			custom: custom(span),
			queue: matchmaking(
				visits.filter((v) => v.day >= from),
				searches.filter((s) => s.created_at >= from),
				played,
			),
			challenges: {
				created: created.length,
				opened: created.filter((c) => c.opened || c.joined).length,
				joined: created.filter((c) => c.joined).length,
				completed: created.filter((c) => c.completed).length,
				guests: created.filter((c) => c.guest).length,
			},
			rooms: {
				created: customRooms.length,
				started: customRooms.filter((r) => r.started).length,
			},
		};
	}
	return {
		cutoff: cutoff.toISOString(),
		trackingSince: tracking.since?.toISOString().slice(0, 10) ?? null,
		windows: [7, 28, 90].map(window),
	};
}

export type DuelMetrics = Awaited<ReturnType<typeof buildDuelMetrics>>;
