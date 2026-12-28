import AdminMetricsChart from '@/components/admin/AdminMetricsChart';
import Hours from '@/components/admin/duels/Hours';
import {
	Counts,
	Panel,
	percent,
	Rates,
	seconds,
	Stats,
	WindowStats,
} from '@/components/admin/duels/Stats';
import {Button} from '@/components/ui/button';
import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {api} from '@/util/api';
import React, {useState} from 'react';

const columns = 'grid gap-4 lg:grid-cols-2';
const note = 'text-text/60 text-xs leading-relaxed';

function Queue({queue: q}: {queue: WindowStats['queue']}) {
	const f = q.funnel;
	return (
		<>
			<h3 className="mt-2 text-lg font-semibold">Ranked matchmaking</h3>
			<Stats
				rows={[
					['Searches', q.joins.toLocaleString(), 'Includes retries'],
					[
						'Search to match',
						percent(q.started, q.joins),
						q.started.toLocaleString() + ' successful searches',
					],
					['Wait for offer', seconds(q.median), '90th percentile · ' + seconds(q.p90)],
					[
						'Cancelled',
						percent(q.cancelled, q.joins),
						'Median time to cancel · ' + seconds(q.cancelAfter),
					],
				]}
			/>
			<div className={columns}>
				<Panel
					title="Play to first round"
					detail="Distinct signed-in visitors who reached each step on or after their first Play day in this window."
				>
					<Rates
						rows={[
							['Joined lobby', f.joined, f.visitors],
							['Found opponent', f.offered, f.visitors],
							['Ready', f.ready, f.visitors],
							['Started match', f.started, f.visitors],
							['Played a round', f.played, f.visitors],
						]}
					/>
					<p className={note}>
						{f.visitors.toLocaleString()} unique Play visitors · Excludes rematches
					</p>
				</Panel>
				<Panel
					title="Search outcomes"
					detail="Each search counts once when it ends. Wait times measure time to an offer, before ready checks."
				>
					<Rates
						rows={[
							['Found opponent', q.offered, q.joins],
							['Accepted offer', q.ready, q.offered],
							['Started after ready', q.started, q.ready],
						]}
					/>
					<Counts
						rows={[
							['Cancelled', q.cancelled],
							['Search expired', q.expired],
							['Ready timeout', q.timeout],
							['Opponent left', q.opponentLeft],
							['Disconnected', q.disconnected],
							['Replaced', q.replaced],
							['Failed', q.failed],
						]}
					/>
				</Panel>
			</div>
		</>
	);
}

function Races({stats: s}: {stats: WindowStats['ranked']}) {
	return (
		<>
			<Stats
				rows={[
					[
						'Active players',
						s.players.toLocaleString(),
						s.newPlayers.toLocaleString() +
							' new · ' +
							(s.players - s.newPlayers).toLocaleString() +
							' returning',
					],
					[
						'First round played',
						percent(s.paired, s.starts),
						s.paired.toLocaleString() + ' of ' + s.starts.toLocaleString() + ' starts',
					],
					[
						'Played to score',
						percent(s.scored, s.ended),
						s.scored.toLocaleString() +
							' of ' +
							s.ended.toLocaleString() +
							' ended matches',
					],
					[
						'Played on 2+ days',
						percent(s.repeat, s.players),
						s.repeat.toLocaleString() + ' active players returned',
					],
				]}
			/>
			<div className={columns}>
				<AdminMetricsChart
					title="Daily players"
					days={s.days}
					series={[
						{key: 'players', label: 'Active players', color: '#14b8a6'},
						{key: 'returning', label: 'Returning players', color: '#8b8cf6'},
					]}
				/>
				<Panel
					title="Player retention"
					detail={
						<>
							Players who finished a round exactly 1, 7 or 30 days after their first
							start in this mode. Each row covers returns due in the last{' '}
							{s.days.length} full UTC days.
						</>
					}
				>
					<Rates
						rows={s.retention.map(({age, returned, eligible}) => [
							'Day ' + age,
							returned,
							eligible,
						])}
					/>
					<p className={note}>
						Players who started · {s.starters.toLocaleString()}. Active players finished
						a round with an opponent. Returning players had a prior start.
					</p>
				</Panel>
				<AdminMetricsChart
					title="Daily matches"
					days={s.days}
					series={[
						{key: 'starts', label: 'Starts', color: '#8b8cf6'},
						{key: 'paired', label: 'First round', color: '#14b8a6'},
						{key: 'finished', label: 'Played to score', color: '#e9a357'},
					]}
				/>
				<Panel
					title="Match outcomes"
					detail="Recorded by start date. Matches still in progress are excluded from the finish rate."
				>
					<Counts
						rows={[
							['Played to score', s.scored],
							['Resigned', s.resigned],
							['Disconnected', s.disconnected],
							['Inactive', s.inactive],
							['Solve timeout', s.timedOut],
							['Aborted', s.aborted],
							['Empty room', s.empty],
							['Other', s.other],
							['Legacy forfeits', s.forfeited],
							['Still open', s.starts - s.ended],
						]}
					/>
					{s.legacy > 0 && (
						<p className={note}>
							{s.legacy.toLocaleString()} older outcomes inferred from winner and exit
							flags. Older forfeits have no specific reason.
						</p>
					)}
				</Panel>
				<Panel
					title="Competitiveness"
					detail="Sweeps and deciding rounds use matches played to score. Time comparisons exclude DNFs."
				>
					<Rates
						rows={[
							['Sweeps', s.sweeps, s.scored],
							['Decided by one point', s.deciders, s.scored],
							['Photo finishes', s.close, s.timed],
							['Blowout rounds', s.decisive, s.timed],
						]}
					/>
					<p className={note}>
						Photo finishes are wins by at most 0.25s. Blowouts require at least 1s and
						20% of the winning time.
					</p>
				</Panel>
				<Panel
					title="First rounds and rematches"
					detail="Each match counts once. A request is accepted when both players opt in."
				>
					<Counts
						rows={[
							['Neither submitted', s.noSolves],
							['Only one submitted', s.oneSided],
							['Requests', s.requested],
							['Accepted', s.accepted],
						]}
					/>
					<Rates
						rows={[
							['Requests accepted', s.accepted, s.requested],
							['Series with a replay', s.replayed, s.sessions],
						]}
					/>
					<p className={note}>
						{s.sessions.toLocaleString()} series ·{' '}
						{s.sessions ? (s.starts / s.sessions).toFixed(2) : '—'} matches per series
					</p>
				</Panel>
			</div>
		</>
	);
}

function Invitations({data}: {data: WindowStats}) {
	const {rooms, challenges: c} = data;
	return (
		<div className={columns}>
			<Panel
				title="Friend challenges"
				detail="Invite links created in this window. The first visit by someone other than the host counts as an open."
			>
				<Rates
					rows={[
						['Link opened', c.opened, c.created],
						['Joined after open', c.joined, c.opened],
						['Created to joined', c.joined, c.created],
						['Joined to finished', c.completed, c.joined],
						['Created to finished', c.completed, c.created],
					]}
				/>
				<p className={note}>
					Guest joins · {c.guests.toLocaleString()} &nbsp; Links created ·{' '}
					{c.created.toLocaleString()}
				</p>
			</Panel>
			<Panel
				title="Custom rooms"
				detail="Two-player live rooms created in this window. Each room counts once, even if the players rematch."
			>
				<Rates rows={[['Room started', rooms.started, rooms.created]]} />
				<Counts
					rows={[
						['Created', rooms.created],
						['Unstarted', rooms.created - rooms.started],
					]}
				/>
			</Panel>
		</div>
	);
}

export default function AdminDuels() {
	const [range, setRange] = useState('28');
	const [mode, setMode] = useState('Ranked');
	const query = api.admin.getDuelMetrics.useQuery(undefined, {
		refetchInterval: ({state: {data}}) =>
			data?.status === 'preparing' || (data?.status === 'ready' && data.stale)
				? 5000
				: 15 * 60_000,
	});
	const result = query.data;
	if (query.isError || result?.status === 'unavailable')
		return (
			<div className="flex items-center justify-center gap-3 py-12" role="alert">
				1v1 analytics are unavailable.{' '}
				<Button variant="secondary" onClick={() => void query.refetch()}>
					Retry
				</Button>
			</div>
		);
	if (!result || result.status !== 'ready')
		return (
			<p role="status" className="text-text/60 py-12 text-center">
				{result
					? 'Preparing 1v1 analytics. The first report may take a few minutes…'
					: 'Loading 1v1 analytics…'}
			</p>
		);
	const {cutoff, windows} = result.snapshot;
	const data = windows.find((w) => String(w.span) === range)!;
	const ranked = mode === 'Ranked';
	const stats = ranked ? data.ranked : data.custom;
	return (
		<div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-2">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 className="text-xl font-semibold">1v1 analytics</h2>
					<p className={note}>
						{stats.days[0].date} – {cutoff.slice(0, 10)} · Through{' '}
						{cutoff.slice(11, 16)} UTC · Today is partial{' '}
						{result.stale && '· Updating…'}
					</p>
				</div>
				<ToggleGroup
					type="single"
					value={range}
					onValueChange={(v) => v && setRange(v)}
					aria-label="Date range"
				>
					{windows.map(({span}) => (
						<ToggleGroupItem key={span} value={String(span)}>
							{span} days
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</div>
			<ToggleGroup
				type="single"
				value={mode}
				onValueChange={(v) => v && setMode(v)}
				aria-label="Match type"
			>
				{['Ranked', 'Custom'].map((m) => (
					<ToggleGroupItem key={m} value={m}>
						{m}
					</ToggleGroupItem>
				))}
			</ToggleGroup>
			<Races stats={stats} />
			{ranked && <Queue queue={data.queue} />}
			<Hours key={mode + range} ranked={ranked} data={data} />
			<h3 className="mt-2 text-lg font-semibold">Invitations across Play</h3>
			<Invitations data={data} />
			<p className={note}>
				Play visits, queue outcomes, rematch requests and challenge conversions only cover
				new activity.{' '}
				{result.snapshot.trackingSince && (
					<>First recorded Play visit · {result.snapshot.trackingSince} UTC. </>
				)}
				A dash means there is no eligible data.
			</p>
		</div>
	);
}
