import type {ChallengeTarget} from '@/components/play/challenge/ChallengeOptions';
import {PLAY_PATH} from '@/components/play/helpers/links';
import CustomMatchOptions from '@/components/play/match/match-popup/custom-match/CustomMatchOptions';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogHeader, DialogTrigger} from '@/components/ui/dialog';
import {CHALLENGE_TARGETS} from '@/shared/match/challenge';
import {Gear} from 'phosphor-react';
import React from 'react';
import {useHistory, useLocation} from 'react-router-dom';

interface Props {
	event: string;
	target: ChallengeTarget;
	disabled: boolean;
}

export default function MatchPopup({event, target, disabled}: Props) {
	const history = useHistory();
	const params = new URLSearchParams(useLocation().search);
	const custom = params.get('custom');
	const preset = custom && ['222', '333', '444'].includes(custom) ? custom : null;
	const wins = CHALLENGE_TARGETS.find((count) => count === Number(params.get('target')));
	return (
		<Dialog
			defaultOpen={!!preset}
			onOpenChange={(open) => {
				if (!open && preset) history.replace(PLAY_PATH);
			}}
		>
			<DialogTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					aria-label="Custom match"
					title="Custom match"
					disabled={disabled}
					className="text-text/55 hover:text-text -my-1 -mr-2"
				>
					<Gear weight="bold" className="size-5" />
				</Button>
			</DialogTrigger>
			<DialogContent width={420} className="rounded-2xl p-5 sm:p-6">
				<DialogHeader
					title="Custom match"
					description="Invite a friend to an unranked live race. In a two-player match, your friend can join as a guest."
					className="[&_p]:text-text/65 mb-5 [&_p]:mt-2 [&_p]:mb-0 [&_p]:text-sm"
				/>
				<CustomMatchOptions
					initialEvent={preset ?? event}
					initialTarget={preset && wins ? wins : target}
				/>
			</DialogContent>
		</Dialog>
	);
}
