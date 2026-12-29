import type {ChallengeTarget} from '@/components/play/challenge/ChallengeOptions';
import CustomMatchOptions from '@/components/play/match/match-popup/custom-match/CustomMatchOptions';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogHeader, DialogTrigger} from '@/components/ui/dialog';
import {Gear} from 'phosphor-react';
import React from 'react';

interface Props {
	event: string;
	target: ChallengeTarget;
	disabled: boolean;
}

export default function MatchPopup({event, target, disabled}: Props) {
	return (
		<Dialog>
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
					description="An unranked live race. All players must sign in and join before the match starts."
					className="[&_p]:text-text/65 mb-5 [&_p]:mt-2 [&_p]:mb-0 [&_p]:text-sm"
				/>
				<CustomMatchOptions initialEvent={event} initialTarget={target} />
			</DialogContent>
		</Dialog>
	);
}
