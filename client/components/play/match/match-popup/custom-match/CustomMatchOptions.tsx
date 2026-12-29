import ChallengeOptions, {
	ChallengeTarget,
	NumberChoices,
} from '@/components/play/challenge/ChallengeOptions';
import CustomMatch from '@/components/play/match/match-popup/custom-match/CustomMatch';
import {Button} from '@/components/ui/button';
import {GameType} from '@/shared/match/consts';
import {api} from '@/util/api';
import {toastError} from '@/util/toast';
import {ArrowRight} from 'phosphor-react';
import React, {useState} from 'react';

interface Props {
	initialEvent: string;
	initialTarget: ChallengeTarget;
}

export default function CustomMatchOptions({initialEvent, initialTarget}: Props) {
	const [event, setEvent] = useState(initialEvent);
	const [target, setTarget] = useState(initialTarget);
	const [players, setPlayers] = useState(2);
	const create = api.match.createWithNewSession.useMutation({
		onError: (error) => toastError(error),
	});

	if (create.data) {
		return <CustomMatch match={create.data} event={event} target={target} players={players} />;
	}

	return (
		<div className="flex flex-col gap-4">
			<ChallengeOptions
				event={event}
				target={target}
				onEventChange={setEvent}
				onTargetChange={setTarget}
				allowMoreEvents
				disabled={create.isPending}
			/>
			<NumberChoices
				label="Players"
				options={[2, 3, 4, 5, 6]}
				value={players}
				onChange={setPlayers}
				disabled={create.isPending}
			/>
			<Button
				className="h-12 rounded-lg text-base"
				disabled={create.isPending}
				onClick={() =>
					create.mutate({
						event_type: event,
						head_to_head_target_win_count: target,
						min_players: players,
						max_players: players,
						match_type: GameType.HEAD_TO_HEAD,
					})
				}
			>
				{create.isPending ? 'Creating match…' : 'Create custom match'}
				<ArrowRight weight="bold" />
			</Button>
		</div>
	);
}
