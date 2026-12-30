import PageTitle from '@/components/common/PageTitle';
import Blitz from '@/components/play/blitz/Blitz';
import NewChallenge from '@/components/play/challenge/NewChallenge';
import RecentChallenges from '@/components/play/challenge/RecentChallenges';
import DailyCard from '@/components/play/daily/DailyCard';
import GameChallenger from '@/components/play/game/GameChallenger';
import {PLAY_PATH} from '@/components/play/helpers/links';
import Elimination from '@/components/play/logic/Elimination';
import Lobby from '@/components/play/match/match-popup/Lobby';
import PlayLanding from '@/components/play/PlayLanding';
import RankedOverview from '@/components/play/RankedOverview';
import {Button} from '@/components/ui/button';
import {cn} from '@/util/cn';
import {useMe} from '@/util/hooks/useMe';
import {trpc} from '@/util/trpc';
import {Trophy} from 'phosphor-react';
import React, {useEffect, useState} from 'react';
import {Link, useHistory, useLocation} from 'react-router-dom';

const playCard = 'border-tmo-module/15 bg-tmo-module/[0.08] min-w-0 rounded-2xl border';

export default function Play() {
	return useMe() ? <PlayerDashboard /> : <PlayLanding />;
}

function PlayerDashboard() {
	const history = useHistory();
	const {search} = useLocation();
	const autoJoin = new URLSearchParams(search).has('lobby');
	const [inLobby, setInLobby] = useState(autoJoin);

	useEffect(() => {
		void trpc.match.recordPlayVisit.mutate().catch(() => {});
	}, []);

	useEffect(() => {
		if (autoJoin) history.replace(PLAY_PATH);
	}, [autoJoin, history]);

	return (
		<div className="@container/play mx-auto w-full max-w-6xl">
			<PageTitle
				pageName="Play"
				actions={
					<Button variant="ghost" asChild>
						<Link to="/community/leaderboards">
							<Trophy weight="fill" className="text-amber-500" />
							Leaderboard
						</Link>
					</Button>
				}
			/>
			<div className="mx-auto grid max-w-xl grid-cols-1 items-start gap-5 @[46rem]/play:max-w-none @[46rem]/play:grid-cols-[minmax(0,1fr)_clamp(19rem,33%,24rem)] @[60rem]/play:gap-7">
				<aside
					aria-label="Play options"
					inert={inLobby}
					className={cn(
						'contents min-w-0 flex-col gap-5 @[46rem]/play:order-last @[46rem]/play:flex',
						{'hidden opacity-50': inLobby},
					)}
				>
					<div className={cn(playCard, 'p-5')}>
						<GameChallenger onJoin={() => setInLobby(true)} />
					</div>
					<div className={cn(playCard, 'order-last p-5')}>
						<NewChallenge />
						<RecentChallenges />
					</div>
					<section className={cn(playCard, 'order-last px-2 py-4')}>
						<h2 className="text-text/55 mb-1 px-3 text-xs font-semibold tracking-wider uppercase">
							Single player
						</h2>
						<Elimination />
						<Blitz />
					</section>
				</aside>
				{inLobby ? (
					<Lobby onClose={() => setInLobby(false)} />
				) : (
					<div className="min-w-0 space-y-5">
						<DailyCard />
						<RankedOverview />
					</div>
				)}
			</div>
		</div>
	);
}
