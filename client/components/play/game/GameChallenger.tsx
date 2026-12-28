import type {MatchType} from '@/shared/match/consts';
import {PLAY_PATH} from '@/components/play/helpers/links';
import ActivePlayers from '@/components/play/match/ActivePlayers';
import MatchPopup, {MatchPopupPage} from '@/components/play/match/match-popup/MatchPopup';
import {Button} from '@/components/ui/button';
import {Dialog} from '@/components/ui/dialog';
import React, {useEffect, useState} from 'react';
import {useHistory, useLocation} from 'react-router-dom';

export default function GameChallenger({matchType}: {matchType: MatchType}) {
	const history = useHistory();
	const location = useLocation();
	const autoJoin =
		location.pathname === PLAY_PATH && new URLSearchParams(location.search).has('lobby');
	const [page, setPage] = useState(autoJoin ? MatchPopupPage.LOBBY : null);

	useEffect(() => {
		if (autoJoin) history.replace(PLAY_PATH);
	}, [autoJoin, history]);

	return (
		<>
			<div className="flex w-full flex-col justify-center gap-2">
				<Button onClick={() => setPage(MatchPopupPage.LOBBY)} size="lg" className="w-full">
					Join ranked lobby
				</Button>
				<Button
					variant="ghost"
					onClick={() => setPage(MatchPopupPage.CUSTOM_OPTIONS)}
					size="lg"
					className="w-full"
				>
					Custom match
				</Button>
				<ActivePlayers matchType={matchType} />
			</div>
			<Dialog
				open={page !== null}
				onOpenChange={(open) => {
					if (!open) setPage(null);
				}}
			>
				{page !== null && (
					<MatchPopup
						eventType="333"
						initialPage={page}
						minPlayers={2}
						maxPlayers={2}
						matchType={matchType}
						onClose={() => setPage(null)}
					/>
				)}
			</Dialog>
		</>
	);
}
