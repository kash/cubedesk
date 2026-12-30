import DeleteSolveDialog, {useSolveDeletion} from '@/components/solve-info/DeleteSolveDialog';
import SolveInfoDialog from '@/components/solve-info/SolveInfoDialog';
import React from 'react';
import ReactListImport from 'react-list';

// react-list's default export gets double-wrapped by CJS interop during dev transforms.
// (import_react_list.default ends up being the whole module-exports object,
// not the class). Unwrap it here so JSX gets the class.
const ReactList = ((ReactListImport as any).default ?? ReactListImport) as typeof ReactListImport;
import Empty from '@/components/common/Empty';
import HistorySolveRow from '@/components/modules/history/HistorySolveRow';
import {useAnyDialogOpen} from '@/components/ui/dialog';
import {isPopupOpen} from '@/components/ui/popup';
import {setOkSolveDb, toggleDnfSolveDb, togglePlusTwoSolveDb} from '@/db/solves/operations';
import {fetchLastSolve, fetchSolves, FilterSolvesOptions} from '@/db/solves/query';
import {Serialized} from '@/types/serialized';
import {MatchSolve, PublishedSolve, Solve} from '@/types/solve';
import {PublicUserAccount} from '@/types/user';
import {cn} from '@/util/cn';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {useTimerHotkeys} from '@/util/timer/hotkeys';

interface Props {
	temporary?: {
		solves: Solve[];
		setPenalty: (solve: Solve, penalty: Pick<Solve, 'dnf' | 'plus_two'>) => void;
		deleteSolve: (solve: Solve) => void;
	};
	// Serialized rows come from tRPC payloads (Dates arrive as ISO strings)
	solves?: Solve[] | Serialized<Solve>[] | PublishedSolve[] | MatchSolve[];
	publicUser?: PublicUserAccount;
	filterOptions?: FilterSolvesOptions;
	disabled?: boolean;
	reverseOrder?: boolean;
	hotKeysEnabled?: boolean;
	listClassName?: string;
	showDetails?: boolean;
}

// TODO NOW hotkeys for History
export default function History(props: Props) {
	const [selectedSolve, setSelectedSolve] =
		React.useState<React.ComponentProps<typeof SolveInfoDialog>['solve']>(null);
	const dialogFallbackRef = React.useRef<HTMLDivElement>(null);

	const {temporary} = props;
	const deletion = useSolveDeletion(undefined, temporary?.deleteSolve);
	const {reverseOrder, disabled, filterOptions, hotKeysEnabled, listClassName} = props;
	const parentSolves = temporary?.solves ?? props.solves;
	const toggleDnf = temporary
		? (solve: Solve) => temporary.setPenalty(solve, {dnf: !solve.dnf, plus_two: false})
		: toggleDnfSolveDb;
	const togglePlusTwo = temporary
		? (solve: Solve) => temporary.setPenalty(solve, {dnf: false, plus_two: !solve.plus_two})
		: togglePlusTwoSolveDb;

	const solveDbRevision = useSolveDb();
	const dialogOpen = useAnyDialogOpen();

	const filterKey = JSON.stringify(filterOptions ?? null);
	const fetchedSolves = React.useMemo(
		() => (parentSolves ? null : fetchSolves(filterOptions)),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[parentSolves, filterKey, solveDbRevision],
	);
	const solves = parentSolves ?? fetchedSolves ?? [];

	function renderSolveRow(index: number) {
		let solveIndex = index;
		if (reverseOrder) {
			solveIndex = solves.length - index - 1;
		}

		let displayIndex = solves.length - index - 1;
		if (reverseOrder) {
			displayIndex = index;
		}

		const solve = solves[solveIndex];
		return (
			<HistorySolveRow
				onOpenSolve={setSelectedSolve}
				onDeleteSolve={deletion.requestDelete}
				onToggleDnf={toggleDnf}
				onTogglePlusTwo={togglePlusTwo}
				disabled={disabled || !!props.publicUser}
				key={'id' in solve ? solve.id : solveIndex}
				index={displayIndex}
				showDetails={props.showDetails}
				showScramble={props.showDetails && solves.length > 1}
				solve={solve}
			/>
		);
	}

	function getLastSolve() {
		return temporary ? temporary.solves[0] : fetchLastSolve(filterOptions);
	}

	// allow hotkey actions only when explicitly enabled and no any dialogs active
	function isHotKeysEnabled() {
		return hotKeysEnabled && !dialogOpen && !isPopupOpen();
	}

	function okLastSolve() {
		const lastSolve = getLastSolve();
		if (!isHotKeysEnabled() || !lastSolve) return;
		if (temporary) temporary.setPenalty(lastSolve, {dnf: false, plus_two: false});
		else setOkSolveDb(lastSolve);
	}

	function dnfLastSolve() {
		const lastSolve = getLastSolve();
		if (isHotKeysEnabled() && lastSolve) toggleDnf(lastSolve);
	}

	function plusTwoLastSolve() {
		const lastSolve = getLastSolve();
		if (isHotKeysEnabled() && lastSolve) togglePlusTwo(lastSolve);
	}

	function deleteLastSolve() {
		const lastSolve = getLastSolve();
		if (isHotKeysEnabled() && lastSolve) deletion.requestDelete(lastSolve);
	}

	useTimerHotkeys({
		TOGGLE_OK: okLastSolve,
		TOGGLE_DNF: dnfLastSolve,
		DELETE_LAST_TIME: deleteLastSolve,
		TOGGLE_PLUS_TWO: plusTwoLastSolve,
	});

	return (
		<>
			<div
				ref={dialogFallbackRef}
				tabIndex={-1}
				className="box-border h-full w-full overflow-visible px-[5px]"
			>
				<div className="h-full w-full">
					<div
						className={cn('max-h-full overflow-auto', listClassName, {
							'h-full': !solves.length,
						})}
					>
						{!solves.length ? (
							<Empty text="No solves yet" centered />
						) : (
							<ReactList
								itemRenderer={renderSolveRow}
								length={solves.length}
								type="uniform"
							/>
						)}
					</div>
				</div>
			</div>
			<DeleteSolveDialog {...deletion.dialogProps} />
			<SolveInfoDialog
				solve={selectedSolve}
				localOnly={!!temporary}
				publicUser={props.publicUser}
				onOpenChange={(open) => {
					if (!open) setSelectedSolve(null);
				}}
				disabled={disabled}
				focusFallbackRef={dialogFallbackRef}
			/>
		</>
	);
}
