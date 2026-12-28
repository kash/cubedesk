import {MatchConst} from '@/client/shared/match/consts';
import {GameType} from '@/shared/match/consts';
import {Lightning, Sword, Timer} from 'phosphor-react';
import React from 'react';

interface GameMetaData {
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
	[GameType.BLITZ]: {
		icon: <Timer weight="fill" />,
		description: 'How many 3×3 solves can you finish in 3 minutes? Only solve time counts.',
		name: 'Blitz',
		color: '#a78bfa',
	},
};

export function getGameMetaData(gameType: GameType) {
	return gameTypeData[gameType];
}

export default function GameCard({
	gameType,
	children,
}: {
	gameType: GameType;
	children: React.ReactNode;
}) {
	const {color, name, description, icon} = getGameMetaData(gameType);

	return (
		<div className="border-tmo-module/10 bg-tmo-module/[0.025] flex h-full flex-col gap-5 rounded-2xl border p-5">
			<div className="flex flex-col items-start gap-3">
				<div className="flex items-center gap-3">
					<span
						className="bg-tmo-module/5 flex size-10 items-center justify-center rounded-xl text-xl leading-none"
						style={{color}}
					>
						{icon}
					</span>
					<h2 className="m-0 font-sans text-xl font-medium tracking-tight">{name}</h2>
				</div>
				<p className="text-text/60 m-0 text-base leading-relaxed font-normal @3xl:min-h-[3lh]">
					{description}
				</p>
			</div>
			{children}
		</div>
	);
}
