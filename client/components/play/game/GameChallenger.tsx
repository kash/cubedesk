import {GameContext} from '@/components/play/game/Game';
import ActivePlayers from '@/components/play/match/ActivePlayers';
import MatchPopup, {MatchPopupPage} from '@/components/play/match/match-popup/MatchPopup';
import {Button} from '@/components/ui/button';
import {Dialog} from '@/components/ui/dialog';
import React, {useContext, useEffect, useState} from 'react';
import {useHistory, useLocation} from 'react-router-dom';

export default function GameChallenger() {
	const {gameType, multiplayerOnly, multiplayer, linkCode} = useContext(GameContext);
	const history = useHistory();
	const location = useLocation();
	const autoJoin =
		!linkCode && multiplayerOnly && new URLSearchParams(location.search).has('lobby');
	const [page, setPage] = useState(autoJoin ? MatchPopupPage.LOBBY : null);

	useEffect(() => {
		if (autoJoin) history.replace(location.pathname);
	}, [autoJoin, history, location.pathname]);

	if (!multiplayer) return null;

	let joinLobbyButton: React.ReactNode = null;
	const challengeButton = (
		<Button
			variant="ghost"
			onClick={() => setPage(MatchPopupPage.HOME)}
			size="lg"
			className="w-full"
		>
			{'Challenge'}
		</Button>
	);

	// Custom styling on plain button when multiplayer only
	if (multiplayerOnly) {
		joinLobbyButton = (
			<Button
				variant="default"
				onClick={() => setPage(MatchPopupPage.LOBBY)}
				size="lg"
				className="w-full"
			>
				{'Join Lobby'}
			</Button>
		);
	}

	return (
		<>
			<div className="flex w-full flex-col justify-center gap-2">
				{joinLobbyButton}
				{challengeButton}
				<ActivePlayers matchType={gameType} />
			</div>
			<Dialog
				open={page !== null}
				onOpenChange={(open) => {
					if (!open) {
						setPage(null);
					}
				}}
			>
				{page !== null && (
					<MatchPopup
						eventType="333"
						initialPage={page}
						minPlayers={2}
						maxPlayers={2}
						matchType={gameType}
						onClose={() => setPage(null)}
					/>
				)}
			</Dialog>
		</>
	);
}
