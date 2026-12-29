import {MatchConst} from '@/client/shared/match/consts';
import {PLAY_PATH} from '@/components/play/helpers/links';
import ActivePlayers from '@/components/play/match/ActivePlayers';
import {Button} from '@/components/ui/button';
import {GameType} from '@/shared/match/consts';
import {Lightning, Play} from 'phosphor-react';
import React from 'react';
import {useHistory} from 'react-router-dom';

export default function GameChallenger({onJoin}: {onJoin?: () => void}) {
	const history = useHistory();

	return (
		<section>
			<h2 className="m-0 flex items-center gap-2.5 text-lg font-semibold tracking-tight">
				<Lightning weight="fill" className="size-5 text-amber-500" />
				Ranked 1v1
			</h2>
			<p className="text-text/60 mt-1.5 mb-4 text-sm">
				Race live on 3×3. First to {MatchConst.HEAD_TO_HEAD_FIRST_TO_COUNT} wins.
			</p>
			<Button
				onClick={onJoin ?? (() => history.push(`${PLAY_PATH}?lobby=1`))}
				className="h-14 w-full rounded-xl bg-linear-to-b from-white/30 to-black/10 text-lg font-semibold tracking-tight shadow-sm transition-[filter] hover:brightness-105 active:brightness-95"
			>
				<Play weight="fill" className="size-5" />
				Play online
			</Button>
			<ActivePlayers matchType={GameType.HEAD_TO_HEAD} />
		</section>
	);
}
