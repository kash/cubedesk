import {getHeadToHeadPlayerStatusInfo} from '@/client/shared/game-logic/head-to-head';
import Avatar from '@/components/common/avatar/Avatar';
import EloChange from '@/components/play/match/match-over/EloChange';
import Lobby from '@/components/play/match/match-popup/Lobby';
import {Button} from '@/components/ui/button';
import {GameType} from '@/shared/match/consts';
import {ClientMatch} from '@/types/match';
import {PublicUserAccount} from '@/types/user';
import {cn} from '@/util/cn';
import {useMe} from '@/util/hooks/useMe';
import {socketClient} from '@/util/socket/socketio';
import {ArrowsClockwise, Trophy} from 'phosphor-react';
import React, {useState} from 'react';

interface Props {
	match: ClientMatch;
	matchType: GameType;
	exitMatch: () => void;
	rematchPlayers: PublicUserAccount[];
	spectating: boolean;
}

function resultDetail(match: ClientMatch) {
	const loser = match.participants?.find((player) => player.lost);
	switch (match.end_reason) {
		case 'DISCONNECT':
			return 'A player disconnected and did not return.';
		case 'INACTIVITY':
			return 'Time ran out before the next solve started.';
		case 'SOLVE_TIMEOUT':
			return 'The solve time limit expired.';
		case 'EMPTY_ROOM':
			return 'Both players left the match.';
		case 'EXPIRED':
			return 'The match expired.';
		case 'ACCOUNT_DELETED':
			return 'A player’s account was deleted.';
		case 'ABORT':
			return 'A player left before the first solve.';
		case 'RESIGNATION':
			return 'By resignation';
		case 'SCORE':
			return null;
		case null:
		case undefined:
			if (loser?.resigned) return 'By resignation';
			if (loser?.forfeited) return 'By forfeit';
			return null;
	}
}

export default function MatchOver({
	match,
	matchType,
	exitMatch,
	rematchPlayers,
	spectating,
}: Props) {
	const me = useMe();
	const [newMatch, setNewMatch] = useState(false);
	const participants = match.participants ?? [];
	const winner = participants.find((player) => player.won);
	const cancelled = match.aborted || (!winner && !participants.some((player) => player.lost));
	const played = participants.some((p) => p.solves?.length);
	const isPlayer = !spectating && participants.some((p) => p.user_id === me.id);
	const canRematch = isPlayer && participants.length > 1 && !!match.ended_at;
	const requested = rematchPlayers.some((player) => player.id === me.id);
	const opponent = rematchPlayers.find((player) => player.id !== me.id);
	const isWinner = isPlayer && winner?.user_id === me.id;
	const title = cancelled
		? played
			? 'No contest'
			: 'Match unplayed'
		: isWinner
			? 'You won!'
			: isPlayer
				? 'You lost'
				: `${winner?.user?.username ?? 'Opponent'} won`;

	function leaveRematch() {
		socketClient().emit('playerLeftRematchQueue', match.id);
	}

	if (newMatch) {
		return <Lobby matchType={matchType} onCancel={() => setNewMatch(false)} />;
	}

	return (
		<div className="flex flex-col items-center text-center">
			<h3 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h3>
			<p className="text-text/70 mt-1 text-sm">{resultDetail(match)}</p>
			{cancelled ? (
				<p className="text-text/70 text-sm">No win, loss or Elo change.</p>
			) : (
				<EloChange userId={me.id} eloLogs={match.elo_log ?? []} />
			)}
			<div className="my-6 grid w-full grid-cols-2 gap-3">
				{participants.map((player) => (
					<div
						key={player.id}
						className={cn(
							'bg-module flex min-w-0 flex-col items-center gap-2 rounded-xl border p-3',
							{
								'border-success/60 bg-success/10': player.won,
								'border-tmo-module/10': !player.won,
							},
						)}
					>
						<Avatar hideBadges target="_blank" vertical user={player.user} />
						{played && matchType === GameType.HEAD_TO_HEAD && (
							<span className="flex items-center gap-2 text-2xl font-semibold tabular-nums">
								{player.won && (
									<Trophy className="text-success size-5" weight="fill" />
								)}
								{
									getHeadToHeadPlayerStatusInfo(
										player.user_id,
										0,
										player.solves ?? [],
										match,
									).points
								}
							</span>
						)}
					</div>
				))}
			</div>
			{canRematch && (
				<>
					<div role="status" className="mb-3 text-sm font-medium">
						{requested
							? 'Waiting for the other player…'
							: opponent && `${opponent.username} wants a rematch`}
					</div>
					<Button
						className="h-12 w-full text-base"
						size="lg"
						onClick={() => {
							if (requested) leaveRematch();
							else socketClient().emit('playerJoinedRematchQueue', match.id);
						}}
					>
						<ArrowsClockwise weight="bold" />
						{requested ? 'Cancel request' : opponent ? 'Accept rematch' : 'Rematch'}
					</Button>
				</>
			)}
			<div className="mt-3 flex w-full gap-3">
				{isPlayer && (
					<Button
						className="h-11 flex-1"
						variant="secondary"
						onClick={() => {
							leaveRematch();
							setNewMatch(true);
						}}
					>
						Join Lobby
					</Button>
				)}
				<Button className="h-11 flex-1" variant="ghost" onClick={exitMatch}>
					Exit
				</Button>
			</div>
		</div>
	);
}
