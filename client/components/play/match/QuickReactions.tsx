import {MatchUpdateChat} from '@/client/shared/match/types';
import {sendMatchChat} from '@/components/modules/chat/ChatBox';
import {useGamePlayerId} from '@/components/play/game/Game';
import {Button} from '@/components/ui/button';
import {HandsClapping, Handshake} from 'phosphor-react';
import React, {useEffect, useState} from 'react';

const reactions = [
	{message: 'Nice solve', Icon: HandsClapping},
	{message: 'GG', Icon: Handshake},
];

export function LatestMessage({message}: {message?: MatchUpdateChat}) {
	const playerId = useGamePlayerId();
	if (!message) return null;

	return (
		<p role="status" className="text-text/70 m-0 max-w-full truncate text-center text-xs">
			<strong>{message.user.id === playerId ? 'You' : message.user.username}</strong> “
			{message.message}”
		</p>
	);
}

export function useQuickReactions(matchId: string) {
	const [sending, setSending] = useState(false);
	useEffect(() => {
		if (!sending) return;
		const timeout = setTimeout(() => setSending(false), 1200);
		return () => clearTimeout(timeout);
	}, [sending]);

	return reactions.map(({message, Icon}) => ({
		message,
		Icon,
		disabled: sending,
		send() {
			sendMatchChat(matchId, message);
			setSending(true);
		},
	}));
}

export default function QuickReactions({matchId}: {matchId: string}) {
	const options = useQuickReactions(matchId);
	return (
		<div className="flex items-center justify-center gap-2">
			{options.map(({message, Icon, disabled, send}) => (
				<Button
					key={message}
					size="sm"
					variant="secondary"
					disabled={disabled}
					onClick={(event) => {
						event.currentTarget.blur();
						send();
					}}
				>
					<Icon weight="bold" /> {message}
				</Button>
			))}
		</div>
	);
}
