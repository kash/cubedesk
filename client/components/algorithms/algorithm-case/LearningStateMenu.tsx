import {badgeVariants} from '@/components/ui/badge';
import {buttonVariants} from '@/components/ui/button';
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
import {CaretDown, CheckCircle, CircleDashed, CircleHalf} from 'phosphor-react';
import React from 'react';

const TRACKED_STATES = {
	learning: {variant: 'warning', Icon: CircleHalf},
	learned: {variant: 'success', Icon: CheckCircle},
} as const;

const MENU_ORDER: AlgorithmLearningStateValue[] = ['learning', 'learned', 'not_started'];

interface Props {
	algoExt: AlgorithmWithProgress;
	className?: string;
	showLabel?: boolean;
}

function isLearningState(value: string): value is AlgorithmLearningStateValue {
	return (ALGORITHM_LEARNING_STATES as readonly string[]).includes(value);
}

export default function LearningStateMenu(props: Props) {
	useAlgorithmDb();
	const algo = fetchAlgorithmById(props.algoExt.id) ?? props.algoExt;
	const state = algo.learning_state;
	const tracked = state === 'not_started' ? null : TRACKED_STATES[state];
	const Icon = tracked?.Icon ?? CircleDashed;

	function selectState(value: string) {
		if (!isLearningState(value)) return;
		setAlgorithmLearningState(algo, value).catch(toastError);
	}

	return (
		<DropdownMenu>
			{tracked || props.showLabel ? (
				<DropdownMenuTrigger
					className={cn(
						badgeVariants({
							variant: tracked?.variant ?? 'outline',
							size: props.showLabel ? 'default' : 'sm',
						}),
						'focus-visible:outline-primary cursor-pointer gap-1 focus-visible:outline-2',
						props.className,
					)}
					aria-label={`Learning progress: ${ALGORITHM_LEARNING_STATE_LABELS[state]}`}
				>
					<Icon weight={tracked ? 'fill' : 'regular'} className="!size-3.5" aria-hidden />
					{ALGORITHM_LEARNING_STATE_LABELS[state]}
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
							{ALGORITHM_LEARNING_STATE_LABELS[value]}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
