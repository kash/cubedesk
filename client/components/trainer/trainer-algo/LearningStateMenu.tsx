import {badgeVariants} from '@/components/ui/badge';
import {buttonVariants} from '@/components/ui/button';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {TrainerAlgorithmExtended} from '@/db/trainer/init';
import {setTrainerLearningState} from '@/db/trainer/operations';
import {fetchTrainerAlgorithmById} from '@/db/trainer/query';
import {
	TRAINER_LEARNING_STATE_LABELS,
	TRAINER_LEARNING_STATES,
	TrainerLearningStateValue,
} from '@/shared/trainer/progress';
import {cn} from '@/util/cn';
import {useTrainerDb} from '@/util/hooks/useTrainerDb';
import {toastError} from '@/util/toast';
import {CaretDown, CheckCircle, CircleDashed, CircleHalf} from 'phosphor-react';
import React from 'react';

const TRACKED_STATES = {
	learning: {variant: 'warning', Icon: CircleHalf},
	learned: {variant: 'success', Icon: CheckCircle},
} as const;

const MENU_ORDER: TrainerLearningStateValue[] = ['learning', 'learned', 'not_started'];

interface Props {
	algoExt: TrainerAlgorithmExtended;
	className?: string;
}

function isLearningState(value: string): value is TrainerLearningStateValue {
	return (TRAINER_LEARNING_STATES as readonly string[]).includes(value);
}

export default function LearningStateMenu(props: Props) {
	useTrainerDb();
	const algo = fetchTrainerAlgorithmById(props.algoExt.id) ?? props.algoExt;
	const state = algo.learning_state;
	const tracked = state === 'not_started' ? null : TRACKED_STATES[state];

	function selectState(value: string) {
		if (!isLearningState(value)) return;
		setTrainerLearningState(algo, value).catch(toastError);
	}

	return (
		<DropdownMenu>
			{tracked ? (
				<DropdownMenuTrigger
					className={cn(
						badgeVariants({variant: tracked.variant, size: 'sm'}),
						'focus-visible:outline-primary cursor-pointer gap-1 focus-visible:outline-2',
						props.className,
					)}
					aria-label={`Learning progress: ${TRAINER_LEARNING_STATE_LABELS[state]}`}
				>
					<tracked.Icon weight="fill" className="!size-3.5" aria-hidden />
					{TRAINER_LEARNING_STATE_LABELS[state]}
					<CaretDown className="!size-3" aria-hidden />
				</DropdownMenuTrigger>
			) : (
				<DropdownMenuTrigger
					className={cn(
						buttonVariants({variant: 'ghost', size: 'icon-xs'}),
						'text-text/45 hover:text-text',
						props.className,
					)}
					aria-label="Track learning progress"
					title="Track learning progress"
				>
					<CircleDashed aria-hidden />
				</DropdownMenuTrigger>
			)}
			<DropdownMenuContent align="start">
				<DropdownMenuRadioGroup value={state} onValueChange={selectState}>
					{MENU_ORDER.map((value) => (
						<DropdownMenuRadioItem key={value} value={value}>
							{TRAINER_LEARNING_STATE_LABELS[value]}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
