import AvatarImage from '@/components/common/avatar/AvatarImage';
import {Duel} from '@/components/play/match/helpers/rounds';
import {useMatchContext} from '@/components/play/match/Match';
import {Badge} from '@/components/ui/badge';
import {isMatchGuest} from '@/shared/match/consts';
import {cn} from '@/util/cn';
import {useSocketListener} from '@/util/hooks/useSocketListener';
import {getTimeString} from '@/util/time';
import {Fire, Trophy} from 'phosphor-react';
import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';

type Player = Duel['players'][number];

function LiveStatus({player, done, isYou}: Player) {
	const {match} = useMatchContext();
	const rated = match?.match_session?.rated;
	const [started, setStarted] = useState<number | null>(null);
	const [now, setNow] = useState(Date.now);

	useSocketListener(
		'opponentStartedSolve',
		(user, at) => {
			if (user.id === player.user_id && !rated) setStarted(at);
		},
		[player.user_id, rated],
	);
	useSocketListener(
		'opponentEndedSolve',
		(user) => {
			if (user.id === player.user_id) setStarted(null);
		},
		[player.user_id],
	);
	useEffect(() => setStarted(null), [player.solves?.length]);

	const disconnected = player.disconnected_at;
	useEffect(() => {
		if (!started && !disconnected) return;
		setNow(Date.now());
		const interval = setInterval(() => setNow(Date.now()), disconnected ? 1000 : 50);
		return () => clearInterval(interval);
	}, [started, disconnected]);

	if (disconnected) {
		const remaining = Math.max(
			0,
			30 - Math.floor((now - new Date(disconnected).getTime()) / 1000),
		);
		return <span className="text-error">Offline · {remaining}s</span>;
	}
	if (done) return <span className="text-success">{isYou ? 'Waiting' : 'Done'}</span>;
	if (!rated && started) return getTimeString(Math.max(0, now - started) / 1000, 2);
	if (!rated) return 'Unranked';
	return player.user?.elo_rating?.elo_333_rating
		? `${player.user.elo_rating.elo_333_rating} Elo`
		: null;
}

function Identity({entry, ended}: {entry: Player; ended: boolean}) {
	const {player, name, elo} = entry;
	return (
		<div className="flex min-w-0 flex-col items-center gap-1">
			<div className="flex max-w-full flex-col items-center gap-1 font-semibold">
				<span
					className={cn('relative flex rounded-full', {
						'ring-success ring-offset-module ring-2 ring-offset-2': player.won,
					})}
				>
					<AvatarImage user={player.user} small={!ended} />
					{player.won && (
						<Trophy
							weight="fill"
							aria-label="Match winner"
							className="text-warning bg-module absolute -right-2 -bottom-1 size-6 rounded-full p-1"
						/>
					)}
				</span>
				{isMatchGuest(player.user_id) ? (
					<span>{name}</span>
				) : (
					<Link
						to={`/user/${player.user?.username}`}
						target="_blank"
						title={player.user?.username ?? name}
						className="max-w-full truncate hover:underline"
					>
						{name}
					</Link>
				)}
			</div>
			<div className="text-text/60 text-xs tabular-nums">
				{!ended && <LiveStatus {...entry} />}
				{ended && elo?.refunded_at && (player.won ? 'Elo gain reversed' : 'Elo refunded')}
				{ended && elo && !elo.refunded_at && (
					<>
						{elo.player_new_elo_rating} Elo{' '}
						<span
							className={cn('font-semibold', {
								'text-success': elo.elo_change > 0,
								'text-error': elo.elo_change < 0,
							})}
						>
							{elo.elo_change > 0 ? '+' : ''}
							{elo.elo_change}
						</span>
					</>
				)}
			</div>
		</div>
	);
}

export default function DuelScore({duel, ended}: {duel: Duel; ended: boolean}) {
	const {players, completed, target} = duel;
	const leaders = players.filter((entry) => entry.matchPoint);
	const [left, right] = players;
	const showSeries = left.series + right.series > 0;

	return (
		<div className="flex w-full flex-col items-center gap-1 @min-[880px]:gap-3">
			{!ended && (
				<div className="flex w-full items-center justify-between gap-2 text-sm">
					<span className="shrink-0 font-medium">
						Round {completed + 1}
						{leaders.length > 0 && (
							<span className="text-text/60 text-xs"> · First to {target}</span>
						)}
					</span>
					{leaders.length > 0 ? (
						<Badge variant="warning" size="sm" className="min-w-0 shrink" role="status">
							<Fire weight="fill" /> Match point ·{' '}
							<span className="truncate">
								{leaders.length === 2 ? 'Both' : leaders[0].name}
							</span>
						</Badge>
					) : (
						<span className="text-text/60">First to {target}</span>
					)}
				</div>
			)}
			<div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 text-center text-sm">
				<Identity entry={left} ended={ended} />
				<div className="flex flex-col items-center gap-1 @min-[880px]:gap-1.5">
					<div
						aria-label="Round score"
						className={cn(
							'flex items-center gap-3 text-4xl font-semibold tracking-tight tabular-nums',
							{'text-5xl': ended},
						)}
					>
						{left.points}
						<span className="text-text/30 text-2xl">–</span>
						{right.points}
					</div>
					{!ended && target <= 7 && (
						<div aria-hidden="true" className="flex gap-4">
							{players.map(({player, points, matchPoint}) => (
								<div key={player.id} className="flex gap-1">
									{Array.from({length: target}, (_, i) => (
										<span
											key={i}
											className={cn(
												'bg-tmo-module/15 h-1.5 w-2 rounded-full',
												{
													'bg-success': i < points,
													'bg-warning': i < points && matchPoint,
												},
											)}
										/>
									))}
								</div>
							))}
						</div>
					)}
					{showSeries && (
						<span className="text-text/70 text-xs font-medium tabular-nums">
							Series {left.series} – {right.series}
						</span>
					)}
				</div>
				<Identity entry={right} ended={ended} />
			</div>
		</div>
	);
}
