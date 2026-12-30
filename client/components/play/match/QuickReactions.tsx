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

export default function QuickReactions({matchId}: {matchId: string}) {
	const [sending, setSending] = useState(false);
	useEffect(() => {
		if (!sending) return;
		const timeout = setTimeout(() => setSending(false), 1200);
		return () => clearTimeout(timeout);
	}, [sending]);

	return (
		<div className="flex items-center justify-center gap-2">
			{reactions.map(({message, Icon}) => (
				<Button
					key={message}
					size="sm"
					variant="secondary"
					disabled={sending}
					onClick={(event) => {
						event.currentTarget.blur();
						sendMatchChat(matchId, message);
						setSending(true);
					}}
				>
					<Icon weight="bold" /> {message}
				</Button>
			))}
		</div>
	);
}
