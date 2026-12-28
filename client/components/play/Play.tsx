import Blitz from '@/components/play/blitz/Blitz';
import NewChallenge from '@/components/play/challenge/NewChallenge';
import RecentChallenges from '@/components/play/challenge/RecentChallenges';
import Elimination from '@/components/play/logic/Elimination';
import HeadToHead from '@/components/play/logic/HeadToHead';
import React from 'react';

export default function Play() {
	return (
		<div className="@container flex w-full flex-col gap-5">
			<NewChallenge />
			<div className="grid gap-5 @3xl:grid-cols-3">
				<HeadToHead />
				<Elimination />
				<Blitz />
			</div>
			<RecentChallenges />
		</div>
	);
}
