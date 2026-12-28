import {MatchConst} from '@/client/shared/match/consts';
import AuthDialog from '@/components/login/AuthDialog';
import NewChallenge from '@/components/play/challenge/NewChallenge';
import RecentChallenges from '@/components/play/challenge/RecentChallenges';
import Elimination from '@/components/play/logic/Elimination';
import HeadToHead from '@/components/play/logic/HeadToHead';
import {Button} from '@/components/ui/button';
import {GameType} from '@/shared/match/consts';
import {useMe} from '@/util/hooks/useMe';
import {Lightning, Sword} from 'phosphor-react';
import React from 'react';

export interface GameMetaData {
	icon: React.ReactElement;
	description: string;
	name: string;
	color: string;
}

const gameTypeData: Record<GameType, GameMetaData> = {
	[GameType.HEAD_TO_HEAD]: {
		icon: <Lightning weight="fill" />,
		description: `Race a ranked opponent live on 3x3. First to ${MatchConst.HEAD_TO_HEAD_FIRST_TO_COUNT} wins.`,
		name: '1v1',
		color: '#ff9800',
	},
	[GameType.ELIMINATION]: {
		icon: <Sword weight="fill" />,
		description: 'Start with 30 seconds, go 5% faster each solve. How many can you do?',
		name: 'Elimination',
		color: '#42a5f5',
	},
};

export function getGameMetaData(gameType: GameType) {
	return gameTypeData[gameType];
}

export default function Play() {
	const me = useMe();

	return (
		<div className="flex w-full flex-col gap-5">
			<NewChallenge />
			{me ? (
				<div className="grid grid-cols-1 gap-5 md:grid-cols-2">
					<PlayRow>
						<HeadToHead />
					</PlayRow>
					<PlayRow>
						<Elimination />
					</PlayRow>
				</div>
			) : (
				<AuthDialog>
					<Button variant="ghost">Log in for ranked 1v1 and Elimination</Button>
				</AuthDialog>
			)}
			<RecentChallenges />
		</div>
	);
}

interface PlayRowProps {
	children: React.ReactNode;
}

function PlayRow(props: PlayRowProps) {
	return (
		<div className="border-tmo-module/10 bg-tmo-module/[0.025] rounded-2xl border p-6 sm:p-7">
			{props.children}
		</div>
	);
}
