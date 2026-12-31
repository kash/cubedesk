import CopyText from '@/components/common/CopyText';
import Loading from '@/components/common/Loading';
import DailyBoard from '@/components/play/daily/DailyBoard';
import {DailyIcon} from '@/components/play/daily/DailyCard';
import DailyTimer from '@/components/play/daily/DailyTimer';
import {Attempt, clock, Daily, useDaily, useRemaining} from '@/components/play/daily/useDaily';
import {DAILY_PATH, PLAY_PATH} from '@/components/play/helpers/links';
import {Button} from '@/components/ui/button';
import {api} from '@/util/api';
import {getTimeString} from '@/util/time';
import {toastError} from '@/util/toast';
import {ArrowLeft, Bluetooth, Clock} from 'phosphor-react';
import React, {useState} from 'react';
import {flushSync} from 'react-dom';
import {Link} from 'react-router-dom';

export default function DailyScramble() {
	const {data, offset, isPending, refetch} = useDaily();
	return (
		<div className="mx-auto w-full max-w-2xl space-y-5">
			<div className="text-text/65 flex items-center justify-between gap-2 text-sm">
				<Link to={PLAY_PATH} className="hover:text-text inline-flex items-center gap-2">
					<ArrowLeft /> Back to Play
				</Link>
				{data && <ResetClock deadline={data.resetsAt + offset} />}
			</div>
			{data ? (
				<DailyRound key={data.day} daily={data} offset={offset} />
			) : isPending ? (
				<Loading />
			) : (
				<Button variant="secondary" onClick={() => refetch()}>
					Retry loading daily scramble
				</Button>
			)}
		</div>
	);
}

function ResetClock({deadline}: {deadline: number}) {
	const remaining = useRemaining(deadline);
	return (
		<span className="flex items-center gap-1.5 tabular-nums" title="Resets at midnight UTC">
			<Clock /> Resets in {clock(remaining)}
		</span>
	);
}

function DailyRound({daily, offset}: {daily: Daily; offset: number}) {
	const {day, attempt} = daily;
	const submitted = !!attempt?.submitted;
	const utils = api.useUtils();
	const [open, setOpen] = useState(false);
	const date = new Date(day).toLocaleDateString('en-US', {
		month: 'long',
		day: 'numeric',
		timeZone: 'UTC',
	});

	async function update(data: Daily) {
		await utils.dailyScramble.today.cancel();
		utils.dailyScramble.today.setData(undefined, data);
	}

	function refresh(error?: unknown) {
		if (error) toastError(error);
		setOpen(false);
		void utils.dailyScramble.today.invalidate();
	}

	const reveal = api.dailyScramble.reveal.useMutation({
		onSuccess: async (data) => {
			await update(data);
			if (!data.attempt || data.attempt.started || data.attempt.startBy <= data.now)
				setOpen(false);
		},
		onError: refresh,
	});
	const finish = api.dailyScramble.finish.useMutation({
		onSuccess: update,
		onError: refresh,
	});
	const submit = api.dailyScramble.submit.useMutation({
		onSuccess: update,
		onError: refresh,
	});

	function closeAfterSolve() {
		if (
			typeof document.startViewTransition !== 'function' ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		) {
			setOpen(false);
			return;
		}
		document.startViewTransition(() => flushSync(() => setOpen(false)));
	}

	return (
		<>
			<section className="border-tmo-module/15 bg-tmo-module/[0.025] flex flex-col items-center gap-5 rounded-2xl border bg-linear-to-b from-sky-500/10 to-transparent px-5 py-8 text-center">
				<DailyIcon day={day} />
				<div>
					<p className="text-text/60 mb-1 text-sm font-medium">{date} · 3×3</p>
					<h1 className="text-3xl font-semibold tracking-tight">Daily scramble</h1>
				</div>
				{finish.isPending ? (
					<p role="status">Saving your time…</p>
				) : attempt?.timeMs != null ? (
					submitted || !attempt.hasTurns ? (
						<Result
							timeMs={attempt.timeMs}
							plusTwo={attempt.plusTwo}
							date={date}
							ranked={attempt.hasTurns && attempt.timeMs > 0}
						/>
					) : (
						<Review
							timeMs={attempt.timeMs}
							plusTwo={attempt.plusTwo}
							pending={submit.isPending}
							onSubmit={(penalty) => submit.mutate({day, penalty})}
						/>
					)
				) : finish.isError ? (
					<Button variant="secondary" onClick={() => finish.mutate(finish.variables)}>
						Retry saving your time
					</Button>
				) : attempt?.started ? (
					<p className="text-text/65 max-w-sm">
						Your timer already started. Finish in the original tab to record your time.
					</p>
				) : (
					<Ready attempt={attempt} offset={offset} onOpen={() => setOpen(true)} />
				)}
			</section>
			<DailyBoard key={submitted ? 'posted' : 'unposted'} today={day} submitted={submitted} />
			{open && (
				<DailyTimer
					day={day}
					attempt={attempt}
					offset={offset}
					pending={reveal.isPending}
					onReveal={(deviceId) => reveal.mutate({day, deviceId})}
					onClose={() => refresh()}
					onFinish={(result) => {
						finish.mutate(result);
						closeAfterSolve();
					}}
				/>
			)}
		</>
	);
}

function Ready({
	attempt,
	offset,
	onOpen,
}: {
	attempt: Attempt | null;
	offset: number;
	onOpen: () => void;
}) {
	const remaining = useRemaining((attempt?.startBy ?? 0) + offset);
	if (attempt && !remaining) {
		return (
			<p className="text-text/65">
				Time to start expired. Come back tomorrow for a new scramble.
			</p>
		);
	}

	return (
		<>
			<p className="text-text/70 max-w-sm leading-relaxed">
				{attempt
					? 'Reconnect your 3×3 smart cube and start before the countdown ends.'
					: 'Everyone gets the same scramble and one attempt. Connect a 3×3 smart cube to play.'}
			</p>
			<Button size="lg" className="h-12 rounded-xl text-base" onClick={onOpen}>
				<Bluetooth weight="bold" />
				{attempt ? `Continue · ${clock(remaining).slice(3)}` : 'Set up smart cube'}
			</Button>
			<Link
				to="/supported-devices"
				className="text-text/65 hover:text-text text-sm underline underline-offset-4"
			>
				Supported devices
			</Link>
		</>
	);
}

function Review({
	timeMs,
	plusTwo,
	pending,
	onSubmit,
}: {
	timeMs: number;
	plusTwo: boolean;
	pending: boolean;
	onSubmit: (penalty: '+2' | 'DNF' | null) => void;
}) {
	const [penalty, setPenalty] = useState<'+2' | 'DNF' | null>(null);
	const ms = timeMs + (penalty === '+2' ? 2000 : 0);
	return (
		<>
			<div role="status" className="text-5xl font-semibold tabular-nums">
				{penalty === 'DNF' ? 'DNF' : getTimeString(ms / 1000, 3)}
			</div>
			<div className="flex items-center gap-2">
				{(['+2', 'DNF'] as const).map((value) => {
					const locked = value === '+2' && plusTwo;
					const selected = (locked && !penalty) || penalty === value;
					return (
						<Button
							key={value}
							variant={selected ? 'default' : 'secondary'}
							aria-pressed={selected}
							disabled={pending || locked}
							onClick={() => setPenalty(selected ? null : value)}
						>
							{value}
						</Button>
					);
				})}
			</div>
			<Button size="lg" onClick={() => onSubmit(penalty)} disabled={pending}>
				{penalty === 'DNF' ? 'Submit DNF' : 'Post to leaderboard'}
			</Button>
		</>
	);
}

function Result({
	timeMs,
	plusTwo,
	date,
	ranked,
}: {
	timeMs: number;
	plusTwo: boolean;
	date: string;
	ranked: boolean;
}) {
	const time = getTimeString(timeMs / 1000, 3);
	return (
		<>
			<div role="status">
				<div className="text-5xl font-semibold tabular-nums">
					{time}
					{plusTwo && <span className="ml-2 text-xl">+2</span>}
				</div>
				<p className="text-text/65 mt-3 text-sm">
					{!ranked
						? 'No ranked time today. Try again tomorrow.'
						: 'Your time is on today’s leaderboard.'}
				</p>
			</div>
			<CopyText
				text={`CubeDesk Daily Scramble · ${date} · 3×3\n${time}\n${window.location.origin}${DAILY_PATH}`}
				buttonProps={{children: 'Copy result'}}
				toastifyMessageOnCopy="Result copied"
			/>
		</>
	);
}
