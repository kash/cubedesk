import {Duel, DuelRound, formatMatchTime} from '@/components/play/match/helpers/rounds';
import SolveInfoDialog from '@/components/solve-info/SolveInfoDialog';
import {Button} from '@/components/ui/button';
import {MatchSolve} from '@/types/solve';
import {cn} from '@/util/cn';
import {FlagCheckered, Lightning, Timer, Trophy} from 'phosphor-react';
import React, {useState} from 'react';

function gap(round: DuelRound, ended: boolean) {
	if (!round.complete) return ended ? 'Unfinished' : 'Waiting';
	if (!round.winner) return 'Tie';
	if (round.margin === null) return 'DNF';
	if (round.margin < 0.0005) return '<0.001s';
	return formatMatchTime(round.margin) + 's';
}

export function RoundResult({duel, final}: {duel: Duel; final?: boolean}) {
	const {last, players} = duel;
	if (!last) return null;
	const winner = players.find(({player}) => player.user_id === last.winner?.user_id);
	const Icon = last.close ? Timer : last.decisive ? Lightning : FlagCheckered;
	const label = last.close
		? 'Photo finish'
		: last.decisive
			? 'Clear win'
			: `Round ${last.number}`;
	return (
		<div
			role="status"
			key={last.number}
			className={cn(
				'bg-tmo-module/5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 flex items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-xs tabular-nums @min-[880px]:py-2 @min-[880px]:text-sm',
				{
					'bg-warning/10': last.close,
					'py-2 sm:text-sm': final,
					'bg-info/10': last.decisive,
				},
			)}
		>
			<Icon
				weight="fill"
				className={cn('size-4 shrink-0', {
					'text-warning': last.close,
					'text-info': last.decisive,
				})}
			/>
			<span className="shrink-0 font-semibold">
				{final && (last.close || last.decisive) && (
					<span className="hidden sm:inline">Round {last.number} · </span>
				)}
				{label}
			</span>
			<span className="text-text/40">·</span>
			{winner ? (
				<>
					<span className="truncate">{winner.name}</span>
					<span className="shrink-0">won by {gap(last, true)}</span>
				</>
			) : last.solves.every((s) => s?.dnf) ? (
				'Both DNF'
			) : (
				'Tie'
			)}
		</div>
	);
}

interface Props {
	duel: Duel;
	ended: boolean;
}

export default function RoundTable({duel, ended}: Props) {
	const [selected, setSelected] = useState<MatchSolve | null>(null);
	const {players, rounds, fastest} = duel;
	const opponent = players.find(
		({player, isYou}) => !isYou && player.user_id === selected?.user_id,
	)?.player.user;
	const rows = ended ? rounds : [...rounds].reverse();
	const hasPlusTwo = rounds.some((round) => round.solves.some((solve) => solve?.plus_two));
	const hasDnf = rounds.some((round) => round.solves.some((solve) => solve?.dnf));
	const incomplete = rounds.some((round) => !round.complete);

	if (!rounds.length) {
		return (
			<p className="text-text/60 m-auto py-4 text-center text-sm">
				Times appear after the first solve.
			</p>
		);
	}

	return (
		<>
			<table
				className="w-full table-fixed text-center text-sm tabular-nums"
				aria-label="Round results"
			>
				<thead className="text-text/60 bg-module sticky top-0 z-10 text-xs">
					<tr>
						<th scope="col" className="w-[15%] py-2 pl-1 text-left font-medium">
							Round
						</th>
						{players.map(({player, name}) => (
							<th key={player.id} scope="col" className="truncate px-1 font-medium">
								{name}
							</th>
						))}
						<th scope="col" className="w-[23%] pr-1 text-right font-medium">
							Margin
						</th>
					</tr>
				</thead>
				<tbody>
					{rows.map((round) => (
						<tr key={round.number} className="border-tmo-module/10 border-t">
							<th scope="row" className="text-text/60 pl-1 text-left font-normal">
								{round.number}
							</th>
							{round.solves.map((solve, i) => {
								const won = !!solve && round.winner?.user_id === solve.user_id;
								const best = round.complete && solve?.time === fastest;
								return (
									<td key={players[i].player.id} className="py-0.5">
										{solve ? (
											<Button
												variant="ghost"
												size="sm"
												onClick={() => setSelected(solve)}
												className={cn(
													'h-auto min-h-8 max-w-full flex-wrap gap-x-1 gap-y-0 px-1 tabular-nums',
													{
														'text-success font-semibold': won,
														'text-text/70': !won,
														'text-error': solve.dnf,
														'bg-warning/10': best,
													},
												)}
											>
												{won && (
													<Trophy
														weight="fill"
														aria-label="Round winner"
														className="size-3.5"
													/>
												)}
												{solve.dnf ? 'DNF' : formatMatchTime(solve.time)}
												{solve.plus_two && (
													<span
														className="text-warning text-xs"
														title="Penalty included"
													>
														+2
													</span>
												)}
												{best && (
													<Lightning
														weight="fill"
														className="text-warning size-3.5"
														aria-label="Fastest solve"
													/>
												)}
											</Button>
										) : (
											<span className="text-text/40">—</span>
										)}
									</td>
								);
							})}
							<td
								className={cn('text-text/70 pr-1 text-right text-xs', {
									'text-warning font-semibold': round.close,
									'text-info font-medium': round.decisive,
								})}
							>
								{gap(round, ended)}
							</td>
						</tr>
					))}
				</tbody>
				{ended && duel.completed > 0 && (
					<tfoot className="border-tmo-module/15 border-t font-medium">
						{(['average', 'best'] as const).map((key) => (
							<tr key={key}>
								<th
									scope="row"
									className="text-text/70 py-1.5 pl-1 text-left text-xs font-medium"
								>
									{key === 'average' ? 'Average' : 'Best'}
								</th>
								{players.map((p) => (
									<td
										key={p.player.id}
										className={cn({
											'text-warning': p[key] === fastest && key === 'best',
										})}
									>
										{p[key] === null ? '—' : formatMatchTime(p[key])}
									</td>
								))}
								<td />
							</tr>
						))}
					</tfoot>
				)}
			</table>
			{ended && (hasDnf || incomplete || hasPlusTwo) && (
				<p className="text-text/60 mt-1 text-xs">
					{hasPlusTwo && 'Times include +2 penalties. '}
					{(hasDnf || incomplete) && 'Stats exclude DNFs and unfinished rounds.'}
				</p>
			)}
			<SolveInfoDialog
				solve={selected}
				publicUser={opponent}
				disabled
				onOpenChange={(open) => {
					if (!open) setSelected(null);
				}}
			/>
		</>
	);
}
