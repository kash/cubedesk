import {MatchUpdateChat} from '@/client/shared/match/types';
import ChatBox from '@/components/modules/chat/ChatBox';
import DuelScore from '@/components/play/match/DuelScore';
import {Duel, formatMatchTime} from '@/components/play/match/helpers/rounds';
import QuickReactions, {LatestMessage} from '@/components/play/match/QuickReactions';
import RoundTable, {RoundResult} from '@/components/play/match/RoundTable';
import {PenaltyButtons} from '@/components/play/target/TargetTimes';
import {useTimerContext} from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {ClientMatch} from '@/types/match';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {Lightning} from 'phosphor-react';
import React, {useState} from 'react';

interface Props {
	match: ClientMatch;
	duel: Duel;
	messages: MatchUpdateChat[];
}

export default function DuelPanel({match, duel, messages}: Props) {
	const {timerLayout, timeStartedAt, inInspection, focusMode} = useTimerContext();
	const [tab, setTab] = useState('Score');
	const side = !focusMode && (timerLayout === 'right' || timerLayout === 'left');
	const ended = !!match.ended_at;
	const player = duel.players.find((p) => p.isYou)?.player;
	const lastSolve = player?.solves?.at(-1);
	const latest = messages.at(-1);
	const fastest = duel.players.filter((p) => p.best === duel.fastest);

	return (
		<div
			className={cn('@container h-full min-w-0', {invisible: timeStartedAt || inInspection})}
		>
			<div
				className={cn('flex h-full flex-col gap-2', {
					'@min-[880px]:divide-tmo-module/10 @min-[880px]:grid @min-[880px]:grid-cols-3 @min-[880px]:divide-x':
						!side,
					'divide-tmo-module/10 grid grid-rows-[auto_minmax(10rem,1fr)_minmax(9rem,1fr)] divide-y overflow-auto':
						side,
				})}
			>
				{!side && (
					<div className="flex shrink-0 items-center justify-center gap-2 @min-[880px]:hidden">
						{['Score', 'Rounds', 'Chat'].map((name) => (
							<Button
								key={name}
								size="xs"
								variant={tab === name ? 'secondary' : 'ghost'}
								aria-pressed={tab === name}
								onClick={(event) => {
									setTab(name);
									event.currentTarget.blur();
								}}
							>
								{name}
							</Button>
						))}
					</div>
				)}
				<section
					className={cn(
						'flex min-h-0 min-w-0 flex-1 flex-col justify-evenly gap-1 overflow-auto @min-[880px]:flex @min-[880px]:justify-between @min-[880px]:p-3',
						{
							hidden: !side && tab !== 'Score',
							'gap-3 px-1 pt-1 pb-3': side,
						},
					)}
				>
					<DuelScore duel={duel} ended={ended} />
					{duel.last && <RoundResult duel={duel} />}
					{!side && latest && (
						<div className="@min-[880px]:hidden">
							<LatestMessage message={latest} />
						</div>
					)}
					{player && duel.completed > 0 && <QuickReactions matchId={match.id} />}
				</section>
				<section
					className={cn(
						'flex min-h-0 min-w-0 flex-1 flex-col gap-1 @min-[880px]:flex @min-[880px]:p-3',
						{
							hidden: !side && tab !== 'Rounds',
							'pb-2': side,
						},
					)}
				>
					<div className="flex items-center justify-between gap-1">
						<h3 className="m-0 text-sm font-semibold">Rounds</h3>
						{lastSolve && <PenaltyButtons solve={lastSolve} />}
					</div>
					<div className="flex min-h-0 flex-1 flex-col overflow-auto">
						<RoundTable duel={duel} ended={ended} />
					</div>
					{fastest.length > 0 && (
						<div className="text-text/70 flex items-center gap-1.5 text-xs">
							<Lightning weight="fill" className="text-warning size-4 shrink-0" />
							Fastest{' '}
							<strong className="text-text">{formatMatchTime(duel.fastest)}</strong>
							<span className="truncate">
								· {fastest.map((p) => p.name).join(' & ')}
							</span>
						</div>
					)}
				</section>
				<section
					className={cn(
						'flex min-h-0 min-w-0 flex-1 flex-col gap-1 @min-[880px]:flex @min-[880px]:p-3',
						{
							hidden: !side && tab !== 'Chat',
						},
					)}
				>
					<h3 className="m-0 text-sm font-semibold">Match chat</h3>
					<div className="min-h-0 flex-1">
						<ChatBox match={match} messages={messages} disabled={!player} />
					</div>
				</section>
			</div>
		</div>
	);
}

export function CompactScore(props: Props) {
	const {focusMode, mobileFooter, mobileNumpadSlot, timeStartedAt, inInspection} =
		useTimerContext();
	const mobile = useGeneral('mobile_mode');
	const [open, setOpen] = useState(false);
	if (
		timeStartedAt ||
		inInspection ||
		props.match.ended_at ||
		!(focusMode || mobileNumpadSlot || (mobile && mobileFooter?.hidden))
	)
		return null;

	const [left, right] = props.duel.players;
	return (
		<>
			<Button
				size="sm"
				variant="secondary"
				className="h-10 flex-col gap-0 px-2 tabular-nums"
				onClick={() => setOpen(true)}
			>
				{left.points} – {right.points}
				{(left.matchPoint || right.matchPoint) && (
					<span className="text-warning text-xs">Match point</span>
				)}
			</Button>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent width={430}>
					<DialogTitle>Match score</DialogTitle>
					<div className="mt-4 h-72">
						<DuelPanel {...props} />
					</div>
				</DialogContent>
			</Dialog>
		</>
	);
}
