import {Button} from '@/components/ui/button';
import {GameType} from '@/shared/match/consts';
import {useSocketListener} from '@/util/hooks/useSocketListener';
import {socketClient} from '@/util/socket/socketio';
import {UsersThree} from 'phosphor-react';
import React, {useEffect, useState} from 'react';

interface Props {
	matchType: GameType;
	onCancel: () => void;
}

export default function Lobby(props: Props) {
	const {onCancel} = props;
	const [updatedDots, setUpdatedDots] = useState(3);

	const [cooldown, setCooldown] = useState(0);
	useSocketListener('lobbyCooldown', setCooldown);

	useEffect(() => {
		if (cooldown) {
			const timeout = setTimeout(() => setCooldown(cooldown - 1), 1000);
			return () => clearTimeout(timeout);
		}
		socketClient().emit('playerJoinedLobby', {
			event_type: '333',
			game_type: GameType.HEAD_TO_HEAD,
		});
		const interval = setInterval(() => setUpdatedDots((dots) => dots + 1), 400);
		return () => {
			clearInterval(interval);
			socketClient().emit('playerLeftLobby');
		};
	}, [cooldown]);

	function cancelSearch() {
		onCancel();
	}

	let dots = '';
	for (let i = 0; i < Math.floor(updatedDots % 4); i++) {
		dots += '.';
	}

	return (
		<div className="flex items-center justify-center">
			<div className="text-text box-border flex flex-col items-center px-0 pt-[30px] pb-2.5">
				<UsersThree className="mb-[5px] text-[1.2rem]" weight="fill" />
				<p className="mb-5 text-center" role="status">
					{cooldown
						? `You left two matches before the first solve. Searching again in ${cooldown}s.`
						: `Looking for players${dots}`}
				</p>
				<Button variant="secondary" onClick={cancelSearch}>
					{'Cancel'}
				</Button>
			</div>
		</div>
	);
}
