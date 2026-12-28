import AuthDialog from '@/components/login/AuthDialog';
import Blitz from '@/components/play/blitz/Blitz';
import NewChallenge from '@/components/play/challenge/NewChallenge';
import RecentChallenges from '@/components/play/challenge/RecentChallenges';
import Elimination from '@/components/play/logic/Elimination';
import HeadToHead from '@/components/play/logic/HeadToHead';
import {Button} from '@/components/ui/button';
import {cn} from '@/util/cn';
import {useMe} from '@/util/hooks/useMe';
import React from 'react';

export default function Play() {
	const me = useMe();

	return (
		<div className="@container flex w-full flex-col gap-5">
			<NewChallenge />
			<div className={cn('grid gap-5', {'@3xl:grid-cols-3': !!me})}>
				{me && <HeadToHead />}
				{me && <Elimination />}
				<Blitz />
			</div>
			{!me && (
				<AuthDialog>
					<Button variant="ghost">Log in for ranked 1v1 and Elimination</Button>
				</AuthDialog>
			)}
			<RecentChallenges />
		</div>
	);
}
