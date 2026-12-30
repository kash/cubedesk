import {useSolvePending} from '@/db/persist/practice';
import {MatchSolve, PublishedSolve, Solve} from '@/types/solve';
import {cn} from '@/util/cn';
import {getFullFormattedDate} from '@/util/dates';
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
	showDetails?: boolean;
	showScramble?: boolean;
	solve: Solve | MatchSolve | PublishedSolve;
}

const textButtonClass =
	'inline-flex shrink-0 cursor-pointer items-center bg-transparent p-0 text-base outline-none';

// Inactive actions are dimmed and brighten on hover. Only an active +2/DNF gets its color.
const dimmedActionClass = 'opacity-60 hover:opacity-100 focus-visible:opacity-100';

export default function HistorySolveRow(props: Props) {
	const {index, solve, disabled, showDetails} = props;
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

	const actionClass = cn(textButtonClass, {
		'text-text hover:bg-tmo-module/10 focus-visible:bg-tmo-module/10 h-8 min-w-7 justify-center rounded-md px-1.5 text-sm font-medium @sm/detail:min-w-8 @sm/detail:px-2':
			showDetails,
	});
	let actions: ReactNode = null;
	if (!disabled && 'session_id' in solve) {
		actions = (
			<>
				<button
					type="button"
					title="Plus two solve"
					onClick={() => props.onTogglePlusTwo(solve)}
					aria-pressed={plusTwo}
					className={cn(actionClass, {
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
					className={cn(actionClass, {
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
					className={cn(actionClass, dimmedActionClass, {
						"relative after:absolute after:-inset-2 after:content-['']": !showDetails,
					})}
					aria-label="Delete solve"
				>
					<X weight="bold" className="size-4" />
				</button>
			</>
		);
	}

	return (
		<div
			className={
				showDetails
					? 'history-row-detailed'
					: 'box-border flex h-9 w-full flex-row items-center gap-2.5 pr-[5px]'
			}
		>
			<div
				className={cn('text-text shrink-0 opacity-60', {
					'min-w-10 text-base': !showDetails,
					'min-w-6 text-sm': showDetails,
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
						'text-secondary': !dnf && !plusTwo && !showDetails,
						'text-text': !dnf && !plusTwo && showDetails,
						'w-fit text-[17px] font-medium': showDetails,
					},
				)}
				onClick={openSolve}
			>
				{time}
				{sourceIcon}
			</button>

			{showDetails && (
				<>
					<span
						className="history-scramble truncate font-mono"
						title={props.showScramble ? solve.scramble : undefined}
					>
						{props.showScramble && solve.scramble}
					</span>
					{'started_at' in solve && !!solve.started_at && (
						<time title={getFullFormattedDate(solve.started_at)}>
							{new Date(solve.started_at).toLocaleString(undefined, {
								month: 'short',
								day: 'numeric',
								hour: 'numeric',
								minute: '2-digit',
							})}
						</time>
					)}
				</>
			)}
			<div
				className={cn('text-text ml-auto flex shrink-0 flex-row items-center text-base', {
					'gap-2.5 pr-[5px]': !showDetails,
				})}
			>
				{actions}
			</div>
		</div>
	);
}
