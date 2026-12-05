import Avatar from '@/components/common/avatar/Avatar';
import {EloRatingWithUser} from '@/types/elo';
import {Serialized} from '@/types/serialized';
import classNames from 'classnames';
import React from 'react';

interface Props {
	rank: number;
	eloRating: Serialized<EloRatingWithUser>;
}

export default function EloRow(props: Props) {
	const {eloRating, rank} = props;
	const {user, elo_333_rating, games_333_count} = eloRating;
	const gamesLabel = `game${games_333_count === 1 ? '' : 's'}`;

	return (
		<div className="border-text/15 bg-module mb-2 flex w-full flex-row items-center justify-between gap-3 rounded border p-3 sm:p-4">
			<div className="flex min-w-0 flex-1 flex-row items-center">
				<div
					className={classNames(
						'flex size-8 shrink-0 items-center justify-center rounded sm:size-10',
						{
							'bg-button': rank > 3,
							'bg-amber-300': rank === 1,
							'bg-stone-400': rank === 2,
							'bg-amber-700': rank === 3,
						},
					)}
				>
					<span
						className={classNames('text-base font-semibold sm:text-xl', {
							'text-text': rank > 3,
							'text-amber-800': rank === 1,
							'text-stone-800': rank === 2,
							'text-amber-100': rank === 3,
						})}
					>
						#{rank}
					</span>
				</div>
				<div className="ml-2 min-w-0 sm:ml-3">
					<Avatar hideBadges showWcaBadge user={user} />
				</div>
			</div>
			<div className="flex shrink-0 flex-row items-center">
				<div className="flex flex-col items-end sm:items-center">
					<span className="text-primary text-2xl font-bold sm:text-3xl">
						{elo_333_rating}
					</span>
					<span className="text-text/50 hidden text-sm sm:inline">rating</span>
					<span className="text-text/50 text-xs sm:hidden">
						{games_333_count} {gamesLabel}
					</span>
				</div>
				<div className="bg-text/30 mx-3 hidden h-12 w-px sm:block" />
				<div className="hidden flex-col items-center opacity-50 sm:flex">
					<span className="text-text text-3xl font-bold">{games_333_count}</span>
					<span className="text-text text-sm">{gamesLabel}</span>
				</div>
			</div>
		</div>
	);
}
