import {
	getHeadToHeadPlayerStatusInfo,
	getHeadToHeadSolveRowInfo,
	getHeadToHeadTarget,
} from '@/client/shared/game-logic/head-to-head';
import AuthDialog from '@/components/login/AuthDialog';
import ScrambleVisual from '@/components/modules/scramble/ScrambleVisual';
import Game from '@/components/play/game/Game';
import {PLAY_PATH} from '@/components/play/helpers/links';
import {getExistingMatch, MatchInvite} from '@/components/play/helpers/match';
import MatchModule from '@/components/play/target/MatchModule';
import TargetTimes from '@/components/play/target/TargetTimes';
import {Button} from '@/components/ui/button';
import {GameType} from '@/shared/match/consts';
import {getEventTypeName} from '@/util/cubes/util';
import {useMe} from '@/util/hooks/useMe';
import {ArrowRight} from 'phosphor-react';
import React, {useEffect, useState} from 'react';
import {Link, useParams} from 'react-router-dom';

export default function HeadToHead() {
	const {linkCode} = useParams<{linkCode: string}>();
	return <MatchLink key={linkCode} code={linkCode} />;
}

function MatchLink({code}: {code: string}) {
	const me = useMe();
	const [invite, setInvite] = useState<MatchInvite | null>();
	const [ready, setReady] = useState(false);

	useEffect(() => {
		let cancelled = false;
		getExistingMatch(code, me?.id)
			.catch(() => null)
			.then((result) => {
				if (!cancelled) setInvite(result);
			});
		return () => {
			cancelled = true;
		};
	}, [code, me?.id]);

	if (invite === undefined) return <p role="status">Loading match…</p>;
	if (!invite) {
		return (
			<div className="space-y-4">
				<p role="status">
					{me
						? 'This match link is unavailable.'
						: 'This link is unavailable for guest play. You can log in to open a private match or spectator link.'}
				</p>
				{!me && (
					<AuthDialog>
						<Button>Log in</Button>
					</AuthDialog>
				)}
				<Button asChild variant="ghost">
					<Link to={PLAY_PATH}>Back to Play</Link>
				</Button>
			</div>
		);
	}

	const {match} = invite;
	const event = match.match_session?.game_options?.event_type ?? '333';
	if (!me && !match.started_at && !ready) {
		return (
			<section className="border-tmo-module/15 bg-tmo-module/[0.08] mx-auto mt-10 flex max-w-sm flex-col gap-4 rounded-2xl border p-6">
				<div>
					<p className="text-text/60 mb-2 text-sm">Unranked 1v1</p>
					<h2 className="text-2xl font-semibold tracking-tight">
						{getEventTypeName(event)} · First to {getHeadToHeadTarget(match)}
					</h2>
					<p className="text-text/70 mt-3 text-sm">
						Grab your cube. You’ll both get the same scramble when you join. The faster
						solve wins each round.
					</p>
				</div>
				<Button className="h-12" onClick={() => setReady(true)}>
					Join as guest <ArrowRight weight="bold" />
				</Button>
				<AuthDialog>
					<Button variant="ghost">Log in to play with your account</Button>
				</AuthDialog>
			</section>
		);
	}

	return (
		<Game
			invite={invite}
			onMatchUnavailable={() => setInvite(null)}
			loaded
			defaultEventType={event}
			getSolveRowInfo={getHeadToHeadSolveRowInfo}
			getPlayerStatusInfo={getHeadToHeadPlayerStatusInfo}
			gameType={GameType.HEAD_TO_HEAD}
			visual1={<TargetTimes reverse />}
			visual2={<MatchModule />}
			visual3={(context) => (
				<ScrambleVisual scramble={context.scramble} eventType={context.eventType} />
			)}
		/>
	);
}
