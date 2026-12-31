import {getHeadToHeadPlayerStatusInfo} from '@/client/shared/game-logic/head-to-head';
import {MatchUpdateChat} from '@/client/shared/match/types';
import Avatar from '@/components/common/avatar/Avatar';
import {useGamePlayerId} from '@/components/play/game/Game';
import {PLAY_PATH} from '@/components/play/helpers/links';
import DuelScore from '@/components/play/match/DuelScore';
import {Duel} from '@/components/play/match/helpers/rounds';
import EloChange from '@/components/play/match/match-over/EloChange';
import MatchActions from '@/components/play/match/match-over/MatchActions';
import {LatestMessage} from '@/components/play/match/QuickReactions';
import RoundTable, {RoundResult} from '@/components/play/match/RoundTable';
import {Button} from '@/components/ui/button';
import {GameType, isMatchGuest} from '@/shared/match/consts';
import {ClientMatch} from '@/types/match';
import {PublicUserAccount} from '@/types/user';
import {cn} from '@/util/cn';
import {socketClient} from '@/util/socket/socketio';
import {ArrowsClockwise, Lightning, Shuffle, Trophy} from 'phosphor-react';
import React from 'react';

interface Props {
	duel: Duel | null;
	latestMessage?: MatchUpdateChat;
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
	duel,
	latestMessage,
	match,
	matchType,
	exitMatch,
	rematchPlayers,
	spectating,
}: Props) {
	const playerId = useGamePlayerId();
	const participants = match.participants ?? [];
	const winner = participants.find((player) => player.won);
	const cancelled = match.aborted || (!winner && !participants.some((player) => player.lost));
	const played = participants.some((p) => p.solves?.length);
	const isPlayer = !spectating && participants.some((p) => p.user_id === playerId);
	const canRematch = isPlayer && participants.length > 1 && !!match.ended_at;
	const requested = rematchPlayers.some((player) => player.id === playerId);
	const allRequested = participants.every(({user_id}) =>
		rematchPlayers.some(({id}) => id === user_id),
	);
	const requestFrom = rematchPlayers.find((player) => player.id !== playerId);
	const opponent = duel?.players.find(({player}) => player.user_id !== playerId)?.player.user;
	const detail = resultDetail(match);
	const reversed = match.elo_log?.some((log) => log.player_id === playerId && log.refunded_at);
	const isWinner = isPlayer && winner?.user_id === playerId;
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

	return (
		<div className="flex flex-col items-center text-center">
			<h3 className="mx-7 mt-1 text-2xl font-semibold tracking-tight">{title}</h3>
			{detail && <p className="text-text/70 mt-1 text-sm">{detail}</p>}
			{cancelled && <p className="text-text/70 text-sm">No win, loss or Elo change.</p>}
			{duel ? (
				<>
					<div className="my-4 w-full">
						<DuelScore duel={duel} ended />
					</div>
					{played && (
						<div className="bg-module border-tmo-module/10 mb-3 w-full rounded-xl border p-2 sm:p-3">
							{duel.last &&
								!cancelled &&
								(!match.end_reason || match.end_reason === 'SCORE') && (
									<RoundResult duel={duel} final />
								)}
							<div className="max-h-[35vh] overflow-auto">
								<RoundTable duel={duel} ended />
							</div>
							{Number.isFinite(duel.fastest) && (
								<div className="text-text/70 mt-2 flex items-center justify-center gap-1 text-xs">
									<Trophy weight="fill" className="text-success size-3.5" /> Round
									winner
									<Lightning
										weight="fill"
										className="text-warning ml-3 size-3.5"
									/>{' '}
									Fastest solve
								</div>
							)}
						</div>
					)}
					{isPlayer && opponent && played && latestMessage && (
						<div className="mb-3 w-full">
							<LatestMessage message={latestMessage} />
						</div>
					)}
				</>
			) : (
				<>
					{!cancelled &&
						(reversed ? (
							<p className="text-text/65 mt-3 text-sm">
								{isWinner ? 'Elo gain reversed' : 'Elo refunded'}
							</p>
						) : (
							<EloChange userId={playerId} eloLogs={match.elo_log ?? []} />
						))}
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
				</>
			)}
			{canRematch && (requested || requestFrom) && (
				<div
					role="status"
					className="bg-primary/10 mb-2 w-full rounded-lg px-3 py-2 text-sm font-medium"
				>
					{requested
						? allRequested
							? 'Starting rematch…'
							: `Waiting for ${opponent?.username ?? 'the other players'}…`
						: `${requestFrom?.username} wants a rematch`}
				</div>
			)}
			<div className="@container flex w-full flex-wrap gap-2">
				{canRematch && (
					<Button
						className="h-11 flex-1 rounded-lg px-1.5"
						onClick={() => {
							if (requested) leaveRematch();
							else socketClient().emit('playerJoinedRematchQueue', match.id);
						}}
					>
						<ArrowsClockwise weight="bold" className="hidden @min-[330px]:block" />
						{requested ? 'Cancel request' : requestFrom ? 'Accept rematch' : 'Rematch'}
					</Button>
				)}
				{isPlayer && !isMatchGuest(playerId) && (
					<Button className="h-11 flex-1 rounded-lg px-1.5" variant="secondary" asChild>
						<a href={`${PLAY_PATH}?lobby=1`} onClick={leaveRematch}>
							<Shuffle weight="bold" className="hidden @min-[330px]:block" /> Find
							opponent
						</a>
					</Button>
				)}
				{isPlayer && opponent ? (
					<MatchActions
						key={match.id}
						matchId={match.id}
						opponent={opponent}
						played={played}
						exitMatch={exitMatch}
					/>
				) : (
					<Button className="h-11" variant="ghost" onClick={exitMatch}>
						Exit
					</Button>
				)}
			</div>
		</div>
	);
}
