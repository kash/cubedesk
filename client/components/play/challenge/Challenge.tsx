import type {trpc} from '@/util/trpc';
import CopyText from '@/components/common/CopyText';
import Loading from '@/components/common/Loading';
import ChallengeTimer from '@/components/play/challenge/ChallengeTimer';
import {PLAY_PATH} from '@/components/play/helpers/links';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {api} from '@/util/api';
import {cn} from '@/util/cn';
import {getEventTypeName} from '@/util/cubes/util';
import {useMe} from '@/util/hooks/useMe';
import {getTimeString} from '@/util/time';
import {toastError} from '@/util/toast';
import {ArrowLeft, LockSimple, Play, Trophy} from 'phosphor-react';
import React from 'react';
import {Link, useParams} from 'react-router-dom';

type Race = Awaited<ReturnType<typeof trpc.challenge.submit.mutate>>;

export default function Challenge() {
	const {id} = useParams<{id: string}>();
	const me = useMe();
	return (
		<div className="mx-auto w-full max-w-xl py-4 sm:py-8">
			{me && (
				<Link
					to={PLAY_PATH}
					className="text-text/60 hover:text-text mb-6 inline-flex items-center gap-2 text-sm"
				>
					<ArrowLeft /> Back to Play
				</Link>
			)}
			<ChallengePage key={id} id={id} />
		</div>
	);
}

function ChallengePage({id}: {id: string}) {
	const me = useMe();
	const utils = api.useUtils();
	const query = api.challenge.get.useQuery(
		{id},
		{
			retry: false,
			refetchInterval: ({state: {data}}) =>
				data?.state === 'playing' && !data.finished ? 2500 : false,
		},
	);
	const race = query.data;
	const start = api.challenge.start.useMutation({
		onError: (error) => {
			toastError(error);
			void query.refetch();
		},
	});
	const join = api.challenge.join.useMutation({
		onSuccess: (data) => {
			utils.challenge.get.setData({id}, data);
			if (data.state === 'playing' && data.canSolve) {
				start.mutate({id, index: data.rounds.length});
			}
		},
		onError: (error) => {
			toastError(error);
			void query.refetch();
		},
	});
	const submit = api.challenge.submit.useMutation({
		onSuccess: async (data) => {
			await utils.challenge.get.cancel({id});
			utils.challenge.get.setData({id}, data);
		},
		onError: () => void query.refetch(),
	});

	if (!race) {
		if (query.isPending) return <Loading />;
		return (
			<p role="alert">This challenge is unavailable. Check the link or try again later.</p>
		);
	}

	const event = getEventTypeName(race.event);
	const index = race.state === 'playing' ? race.rounds.length : 0;
	const format = `${event} · First to ${race.target}`;
	const opponent = race.state === 'playing' ? race.opponent : null;

	return (
		<div className="flex flex-col gap-6">
			<header>
				<Badge variant="outline" size="sm">
					<LockSimple /> Private · Unranked
				</Badge>
				<h1 className="mt-3 text-3xl font-medium tracking-tight">{format}</h1>
				{race.state === 'open' && (
					<p className="mt-3 text-lg font-medium">
						{race.host} challenged you to a race.
					</p>
				)}
				{(race.state === 'open' || (race.state === 'playing' && !race.finished)) && (
					<p className="text-text/65 mt-2 leading-relaxed">
						The faster solve wins each round. Race the same scrambles now or at
						different times.
					</p>
				)}
			</header>

			{race.state === 'full' && <p>This challenge already has two players.</p>}
			{race.state === 'open' && (
				<Button size="lg" disabled={join.isPending} onClick={() => join.mutate({id})}>
					<Play weight="fill" /> {me ? 'Join challenge' : 'Join as guest'}
				</Button>
			)}
			{race.state === 'playing' && (
				<>
					<section className="border-tmo-module/10 bg-tmo-module/[0.025] flex flex-col gap-5 rounded-2xl border p-5 sm:p-7">
						<div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
							<span className="truncate font-medium">You</span>
							<strong className="text-3xl font-medium tabular-nums">
								{race.myWins} – {race.theirWins}
							</strong>
							<span className="truncate font-medium">{opponent || 'Friend'}</span>
						</div>
						<div role="status" className="text-text/70 text-center text-sm">
							<RaceStatus race={race} />
						</div>
						{!opponent && (
							<div className="flex gap-2">
								<Input
									aria-label="Challenge link"
									value={window.location.href}
									readOnly
									onFocus={(e) => e.target.select()}
								/>
								<CopyText text="self" buttonProps={{children: 'Copy link'}} />
							</div>
						)}
						{race.canSolve &&
							(submit.isError && submit.variables.index === index ? (
								<Button onClick={() => submit.mutate(submit.variables)}>
									Retry saving your solve
								</Button>
							) : (
								<Button
									size="lg"
									disabled={start.isPending || submit.isPending}
									onClick={() => start.mutate({id, index})}
								>
									<Play weight="fill" />
									{submit.isPending
										? 'Saving…'
										: start.isPending
											? 'Preparing scramble…'
											: `Start round ${index + 1}`}
								</Button>
							))}
					</section>
					{!me && !race.finished && (
						<p className="text-text/60 text-center text-sm">
							To return as a guest, open this link in the same browser.
						</p>
					)}
					{index > 0 && <Results race={race} />}
					{start.data && start.variables.index === index && race.canSolve && (
						<ChallengeTimer
							scramble={start.data}
							event={race.event}
							title={`${format} · Round ${index + 1}`}
							onClose={start.reset}
							onSolve={(time) => {
								start.reset();
								submit.mutate({id, index, time});
							}}
						/>
					)}
				</>
			)}
		</div>
	);
}

function RaceStatus({race}: {race: Race}) {
	if (race.finished) {
		return (
			<div className="text-text flex items-center justify-center gap-2 text-lg font-medium">
				<Trophy className="text-amber-500" weight="fill" />
				{race.myWins > race.theirWins ? 'You won!' : `${race.opponent} won`}
			</div>
		);
	}
	if (!race.canSolve) {
		return 'Your times are saved. Come back to this link when your friend finishes.';
	}
	if (!race.opponent && !race.rounds.length) {
		return 'Share the link with one friend. You can start before they join.';
	}
	if (race.opponentReady) {
		return `${race.opponent} has finished this round. Solve to compare times.`;
	}
	if (race.rounds.at(-1)?.theirs === null) {
		const remaining = race.limit - race.rounds.length;
		return `You can solve ${remaining} more ${remaining === 1 ? 'round' : 'rounds'} while you wait.`;
	}
	return `Round ${race.rounds.length + 1} of up to ${race.limit}`;
}

function Results({race}: {race: Race}) {
	return (
		<table className="w-full table-fixed text-center text-sm tabular-nums">
			<caption className="mb-3 text-left text-lg font-medium">Round results</caption>
			<thead className="text-text/60">
				<tr>
					<th className="py-2 font-normal">Round</th>
					<th className="font-normal">You</th>
					<th className="truncate font-normal">{race.opponent || 'Friend'}</th>
					<th className="font-normal">Result</th>
				</tr>
			</thead>
			<tbody>
				{race.rounds.map(({mine, theirs, won}, i) => (
					<tr key={i} className="border-tmo-module/10 border-t">
						<td className="text-text/60 py-3">{i + 1}</td>
						<td className={cn({'text-primary font-semibold': won === true})}>
							{getTimeString(mine / 1000, 3)}
						</td>
						<td className={cn({'text-primary font-semibold': won === false})}>
							{theirs === null ? '—' : getTimeString(theirs / 1000, 3)}
						</td>
						<td>
							{theirs === null
								? 'Pending'
								: won === null
									? 'Tie'
									: won
										? 'Won'
										: 'Lost'}
						</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
