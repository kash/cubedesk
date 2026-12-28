import type {MatchType} from '@/shared/match/consts';
import ActivePlayers from '@/components/play/match/ActivePlayers';
import MatchPopup from '@/components/play/match/match-popup/MatchPopup';
import {getGameMetaData} from '@/components/play/Play';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogHeader} from '@/components/ui/dialog';
import {socketClient} from '@/util/socket/socketio';
import React from 'react';

export default function GameChallenger({matchType}: {matchType: MatchType}) {
	const [matchPopupDialog, setMatchPopupDialog] = React.useState<{
		props: React.ComponentProps<typeof MatchPopup>;
		title: React.ReactNode;
		onClose: () => void;
	} | null>(null);

	function openMatch(joinLobby: boolean) {
		setMatchPopupDialog({
			props: {
				eventType: '333',
				joinLobby,
				minPlayers: 2,
				maxPlayers: 2,
				matchType,
			},
			title: `Play ${getGameMetaData(matchType).name}`,
			onClose: () => {
				socketClient().emit('playerLeftLobby');
			},
		});
	}

	return (
		<>
			<div className="flex w-full flex-col justify-center gap-2">
				<Button onClick={() => openMatch(true)} size="lg" className="w-full">
					Join ranked lobby
				</Button>
				<Button
					variant="ghost"
					onClick={() => openMatch(false)}
					size="lg"
					className="w-full"
				>
					Custom match
				</Button>
				<ActivePlayers matchType={matchType} />
			</div>
			<Dialog
				open={matchPopupDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setMatchPopupDialog(null);
						matchPopupDialog?.onClose?.();
					}
				}}
			>
				{matchPopupDialog && (
					<DialogContent>
						<DialogHeader title={matchPopupDialog.title} />
						<MatchPopup {...matchPopupDialog.props} />
					</DialogContent>
				)}
			</Dialog>
		</>
	);
}
