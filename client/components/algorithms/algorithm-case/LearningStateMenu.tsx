import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {setAlgorithmLearningState} from '@/db/algorithms/operations';
import {fetchAlgorithmById} from '@/db/algorithms/query';
import {
	ALGORITHM_LEARNING_STATE_LABELS,
	ALGORITHM_LEARNING_STATES,
	AlgorithmLearningStateValue,
} from '@/shared/algorithms/progress';
import {cn} from '@/util/cn';
import {useAlgorithmDb} from '@/util/hooks/useAlgorithmDb';
import {toastError} from '@/util/toast';
import {CaretDown, Check, CircleDashed, Minus} from 'phosphor-react';
import React from 'react';

const STATUS_STYLES = {
	learned: {
		Icon: Check,
		color: 'text-[color:color-mix(in_srgb,rgb(var(--theme-text))_38%,#14cb78)]',
	},
	not_learned: {
		Icon: Minus,
		color: 'text-[color:color-mix(in_srgb,rgb(var(--theme-text))_38%,#e78e00)]',
	},
	no_data: {Icon: CircleDashed, color: 'text-text/65'},
} as const;

interface Props {
	algoExt: AlgorithmWithProgress;
	className?: string;
}

function isLearningState(value: string): value is AlgorithmLearningStateValue {
	return (ALGORITHM_LEARNING_STATES as readonly string[]).includes(value);
}

export default function LearningStateMenu(props: Props) {
	useAlgorithmDb();
	const algo = fetchAlgorithmById(props.algoExt.id) ?? props.algoExt;
	const state = algo.learning_state;
	const {color, Icon} = STATUS_STYLES[state];

	function selectState(value: string) {
		if (!isLearningState(value)) return;
		setAlgorithmLearningState(algo, value).catch(toastError);
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				className={cn(
					'group/status focus-visible:outline-primary inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-sm text-xs font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2',
					color,
					props.className,
				)}
				aria-label={`Case status: ${ALGORITHM_LEARNING_STATE_LABELS[state]}`}
			>
				<Icon
					weight={state === 'no_data' ? 'regular' : 'bold'}
					className="size-4"
					aria-hidden
				/>
				{ALGORITHM_LEARNING_STATE_LABELS[state]}
				<CaretDown
					className="text-text/50 group-hover/status:text-text group-data-[state=open]/status:text-text size-3 transition-colors"
					aria-hidden
				/>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start">
				<DropdownMenuRadioGroup value={state} onValueChange={selectState}>
					{ALGORITHM_LEARNING_STATES.map((value) => (
						<DropdownMenuRadioItem key={value} value={value}>
							{ALGORITHM_LEARNING_STATE_LABELS[value]}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
