import {badgeVariants} from '@/components/ui/badge';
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
import {CaretDown} from 'phosphor-react';
import React from 'react';

const STATE_BADGE_VARIANT = {
	not_started: 'outline',
	learning: 'warning',
	learned: 'success',
} as const satisfies Record<TrainerLearningStateValue, string>;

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

	function selectState(value: string) {
		if (!isLearningState(value)) return;
		setTrainerLearningState(algo, value).catch(toastError);
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				className={cn(
					badgeVariants({variant: STATE_BADGE_VARIANT[state], size: 'sm'}),
					'focus-visible:outline-primary cursor-pointer focus-visible:outline-2',
					props.className,
				)}
				aria-label={`Learning state: ${TRAINER_LEARNING_STATE_LABELS[state]}`}
			>
				{TRAINER_LEARNING_STATE_LABELS[state]}
				<CaretDown className="!size-3" aria-hidden />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start">
				<DropdownMenuRadioGroup value={state} onValueChange={selectState}>
					{TRAINER_LEARNING_STATES.map((value) => (
						<DropdownMenuRadioItem key={value} value={value}>
							{TRAINER_LEARNING_STATE_LABELS[value]}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
