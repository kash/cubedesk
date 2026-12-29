import {getChallengeLink} from '@/components/play/helpers/links';
import {api} from '@/util/api';
import {getEventTypeName} from '@/util/cubes/util';
import {CaretRight} from 'phosphor-react';
import React from 'react';
import {Link} from 'react-router-dom';

export default function RecentChallenges() {
	const {data} = api.challenge.recent.useQuery();
	if (!data?.length) return null;

	return (
		<section className="mt-5 min-w-0">
			<h2 className="text-text/60 mb-1 text-xs font-semibold tracking-wider uppercase">
				Recent challenges
			</h2>
			<div className="divide-tmo-module/10 divide-y">
				{data.map((race) => (
					<Link
						key={race.id}
						to={getChallengeLink(race.id)}
						className="text-text hover:text-primary flex items-center gap-2 py-2 text-sm"
					>
						<div className="min-w-0 flex-1">
							<div className="truncate font-medium">
								{race.opponent || 'Waiting for a friend'}
							</div>
							<div className="text-text/60 text-xs">
								{getEventTypeName(race.event)} · First to {race.target}
							</div>
						</div>
						<span className="shrink-0 tabular-nums">
							{race.finished
								? race.myWins > race.theirWins
									? 'Won'
									: 'Lost'
								: 'Resume'}
							{race.opponent && ` · ${race.myWins}–${race.theirWins}`}
						</span>
						<CaretRight aria-hidden="true" />
					</Link>
				))}
			</div>
		</section>
	);
}
