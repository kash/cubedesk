import {useSolvePending} from '@/db/persist/practice';
import {MatchSolve, PublishedSolve, Solve} from '@/types/solve';
import {cn} from '@/util/cn';
import {getTimeString} from '@/util/time';
import {Bluetooth, Cube, X} from 'phosphor-react';
import React, {ReactNode} from 'react';

interface Props {
	onOpenSolve: (solve: Solve | MatchSolve | PublishedSolve) => void;
	onDeleteSolve: (solve: Solve) => void;
	onToggleDnf: (solve: Solve) => void;
	onTogglePlusTwo: (solve: Solve) => void;
	index: number;
	disabled?: boolean;
	solve: Solve | MatchSolve | PublishedSolve;
}

const textButtonClass =
	'inline-flex shrink-0 cursor-pointer items-center bg-transparent p-0 text-base outline-none';

// Inactive actions are dimmed and brighten on hover. Only an active +2/DNF gets its color.
const dimmedActionClass = 'opacity-60 hover:opacity-100 focus-visible:opacity-100';

export default function HistorySolveRow(props: Props) {
	const {index, solve, disabled} = props;
	const pending = useSolvePending('session_id' in solve ? solve.id : undefined);

	function openSolve() {
		props.onOpenSolve(solve);
	}

	const solveTime = solve.time;
	const dnf = solve.dnf;
	const plusTwo = solve.plus_two;
	const isSmartCube = 'is_smart_cube' in solve && solve.is_smart_cube;

	const time = getTimeString(solveTime);

	let sourceIcon: ReactNode = null;
	if ('source_solve_id' in solve && solve.source_solve_id) {
		sourceIcon = (
			<span title="From a smart cube solve" className="text-info ml-2">
				<Cube weight="duotone" className="size-4" aria-hidden />
				<span className="sr-only">From a smart cube solve</span>
			</span>
		);
	} else if (isSmartCube) {
		sourceIcon = (
			<Bluetooth className="text-text relative top-px ml-2 text-[0.9rem] opacity-60" />
		);
	}

	let actions: ReactNode = null;
	if (!disabled && 'session_id' in solve) {
		actions = (
			<>
				<button
					type="button"
					title="Plus two solve"
					onClick={() => props.onTogglePlusTwo(solve)}
					aria-pressed={plusTwo}
					className={cn(textButtonClass, {
						[dimmedActionClass]: !plusTwo,
						'text-warning': plusTwo,
					})}
				>
					{'+2'}
				</button>
				<button
					type="button"
					title="DNF solve"
					onClick={() => props.onToggleDnf(solve)}
					aria-pressed={dnf}
					className={cn(textButtonClass, {
						[dimmedActionClass]: !dnf,
						'text-error': dnf,
					})}
				>
					{'DNF'}
				</button>
				<button
					type="button"
					title="Delete solve"
					onClick={() => props.onDeleteSolve(solve)}
					className={cn(
						textButtonClass,
						dimmedActionClass,
						"relative after:absolute after:-inset-2 after:content-['']",
					)}
					aria-label="Delete solve"
				>
					<X weight="bold" className="size-4" />
				</button>
			</>
		);
	}

	return (
		<div className="box-border flex h-9 w-full flex-row items-center gap-2.5 pr-[5px]">
			<div
				className={cn('text-text min-w-10 shrink-0 text-base opacity-60', {
					'opacity-45': pending,
				})}
			>
				{(index + 1).toLocaleString()}.
			</div>
			<button
				type="button"
				className={cn(
					textButtonClass,
					'font-semibold underline-offset-4 hover:underline focus-visible:underline',
					{
						'opacity-75': pending,
						'text-error': dnf,
						'text-warning': !dnf && plusTwo,
						'text-secondary': !dnf && !plusTwo,
					},
				)}
				onClick={openSolve}
			>
				{time}
				{sourceIcon}
			</button>

			<div className="text-text ml-auto flex shrink-0 flex-row items-center gap-2.5 pr-[5px] text-base">
				{actions}
			</div>
		</div>
	);
}
