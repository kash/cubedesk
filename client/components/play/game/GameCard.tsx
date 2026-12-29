import {BlitzIcon, EliminationIcon} from '@/components/play/game/GameIcons';
import {Button} from '@/components/ui/button';
import {GameType} from '@/shared/match/consts';
import {CaretRight, Trophy} from 'phosphor-react';
import React, {useId} from 'react';

const games = {
	[GameType.HEAD_TO_HEAD]: {name: '1v1'},
	[GameType.ELIMINATION]: {
		name: 'Elimination',
		description: 'Start at 30s. Go 5% faster each solve.',
		icon: EliminationIcon,
	},
	[GameType.BLITZ]: {
		name: 'Blitz',
		description: 'How many 3×3 solves in 3 minutes?',
		icon: BlitzIcon,
	},
};

export function getGameMetaData(type: GameType) {
	return games[type];
}

interface Props extends React.ComponentProps<'button'> {
	gameType: GameType.ELIMINATION | GameType.BLITZ;
	best?: number;
}

export default function GameCard({gameType, best, ...props}: Props) {
	const {name, description, icon: Icon} = games[gameType];
	const descriptionId = useId();
	return (
		<Button
			{...props}
			variant="ghost"
			aria-label={`Play ${name}`}
			aria-describedby={descriptionId}
			className="group h-auto w-full justify-start gap-3 rounded-xl px-3 py-3 text-left whitespace-normal"
		>
			<Icon className="size-9" />
			<span className="flex min-w-0 flex-1 flex-col gap-0.5">
				<span className="flex flex-wrap items-center gap-2 text-base font-semibold tracking-tight">
					{name}
					{!!best && (
						<span
							className="text-text/65 flex items-center gap-1 text-xs tabular-nums"
							title="Personal best"
						>
							<Trophy weight="fill" className="size-3.5 text-amber-500" />
							{best}
						</span>
					)}
				</span>
				<span
					id={descriptionId}
					className="text-text/60 text-xs leading-relaxed font-normal"
				>
					{description}
				</span>
			</span>
			<CaretRight weight="bold" className="text-text/40 group-hover:text-text" />
		</Button>
	);
}
