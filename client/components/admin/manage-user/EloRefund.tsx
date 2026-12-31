import type {AppRouter} from '@/server/trpc/router';
import type {inferRouterOutputs} from '@trpc/server';
import Checkbox from '@/components/common/Checkbox';
import {getMatchPath} from '@/components/play/helpers/links';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Checkbox as MatchCheckbox} from '@/components/ui/checkbox';
import {Label} from '@/components/ui/label';
import {MAX_REFUND_MATCHES} from '@/shared/match/consts';
import {api} from '@/util/api';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {ArrowSquareOut} from 'phosphor-react';
import React from 'react';

interface Props {
	userId: string;
	selected: string[] | null;
	onChange: (ids: string[] | null) => void;
	disabled: boolean;
}

export default function EloRefund({userId, selected, onChange, disabled}: Props) {
	const query = api.admin.getRefundableMatches.useInfiniteQuery(
		{userId},
		{
			enabled: selected !== null,
			getNextPageParam: (page) => page.nextCursor,
			refetchOnWindowFocus: false,
			gcTime: 0,
		},
	);
	const matches = query.data?.pages.flatMap((page) => page.matches) ?? [];
	return (
		<div className="my-3">
			<Checkbox
				text="Refund Elo for 1v1 cheating"
				checked={selected !== null}
				disabled={disabled}
				onCheckedChange={(checked) => onChange(checked ? [] : null)}
			/>
			{selected && (
				<>
					<p className="text-text/65 mt-1 mb-3 text-sm">
						Select the affected wins. We’ll remove this player’s gains and restore each
						opponent’s losses.
					</p>
					<div className="border-tmo-module/15 divide-tmo-module/10 max-h-56 divide-y overflow-y-auto rounded-lg border text-sm">
						{query.isPending && <p className="m-0 p-3">Loading matches…</p>}
						{query.isSuccess && !matches.length && !query.hasNextPage && (
							<p className="text-text/65 m-0 p-3">No eligible rated wins.</p>
						)}
						{matches.map((match) => (
							<RefundMatch
								key={match.id}
								match={match}
								selected={selected}
								onChange={onChange}
								disabled={disabled}
							/>
						))}
						{query.isError ? (
							<div role="alert" className="px-3 py-2">
								Couldn’t load matches.
								<Button
									variant="link"
									size="sm"
									onClick={() => void query.refetch()}
								>
									Retry
								</Button>
							</div>
						) : (
							query.hasNextPage && (
								<Button
									variant="ghost"
									size="sm"
									className="w-full"
									disabled={query.isFetching}
									onClick={() => void query.fetchNextPage()}
								>
									{query.isFetching ? 'Loading…' : 'Load older matches'}
								</Button>
							)
						)}
					</div>
					{matches.length > 0 && (
						<p className="text-text/65 mt-2 mb-0 text-xs" aria-live="polite">
							{selected.length} selected
							{selected.length === MAX_REFUND_MATCHES && ' (maximum)'}
						</p>
					)}
				</>
			)}
		</div>
	);
}

type RefundableMatch =
	inferRouterOutputs<AppRouter>['admin']['getRefundableMatches']['matches'][number];

function RefundMatch({
	match,
	selected,
	onChange,
	disabled,
}: {
	match: RefundableMatch;
	selected: string[];
	onChange: (ids: string[]) => void;
	disabled: boolean;
}) {
	const date =
		match.endedAt &&
		new Date(match.endedAt).toLocaleString(undefined, {
			dateStyle: 'medium',
			timeStyle: 'short',
		});
	const checked = selected.includes(match.id);
	const id = 'refund-' + match.id;
	return (
		<div className="flex items-center gap-3 px-3 py-2.5">
			<MatchCheckbox
				id={id}
				checked={checked}
				disabled={disabled || (!checked && selected.length >= MAX_REFUND_MATCHES)}
				onCheckedChange={(value) =>
					onChange(
						value
							? [...selected, match.id]
							: selected.filter((item) => item !== match.id),
					)
				}
			/>
			<Label htmlFor={id} className="block min-w-0 flex-1 cursor-pointer">
				<span className="flex items-center gap-2">
					<span className="truncate">vs. {match.opponent || 'Opponent'}</span>
					{match.reported && (
						<Badge size="sm" variant="warning">
							Reported
						</Badge>
					)}
				</span>
				<span className="text-text/60 mt-1 block text-xs font-normal">
					{getEventTypeInfoById(match.eventType)?.name ?? match.eventType}
					{date && ' · ' + date}
				</span>
			</Label>
			<div className="text-right text-xs tabular-nums">
				<div>{match.gain} removed</div>
				<div className="text-text/65 mt-1">{match.loss} restored</div>
			</div>
			{match.spectateCode && (
				<a
					href={getMatchPath(match.spectateCode)}
					target="_blank"
					rel="noopener noreferrer"
					aria-label="View match"
					className="text-text/65 hover:text-text"
				>
					<ArrowSquareOut size={17} aria-hidden />
				</a>
			)}
		</div>
	);
}

export function RefundHistory({ids}: {ids: string[]}) {
	if (!ids.length) return null;
	return (
		<span className="block">
			Elo reversed for {ids.length} {ids.length === 1 ? 'match' : 'matches'}
		</span>
	);
}
