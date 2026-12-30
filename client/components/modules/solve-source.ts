import {useSolveDeletion} from '@/components/solve-info/DeleteSolveDialog';
import {MemoryTable} from '@/db/memory/table';
import {setOkSolveDb, toggleDnfSolveDb, togglePlusTwoSolveDb} from '@/db/solves/operations';
import {fetchLastSolve, fetchSolves, FilterSolvesOptions} from '@/db/solves/query';
import {Solve} from '@/types/solve';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {createContext, useContext, useMemo} from 'react';

export interface TemporarySolves {
	solves: Solve[];
	setPenalty: (solve: Solve, penalty: Pick<Solve, 'dnf' | 'plus_two'>) => void;
	deleteSolve: (solve: Solve) => void;
}

export const TemporarySolvesContext = createContext<TemporarySolves | undefined>(undefined);

export function useModuleSolveSource() {
	const revision = useSolveDb();
	const solves = useContext(TemporarySolvesContext)?.solves;
	return useMemo(() => {
		if (!solves) return {query: fetchSolves, revision};
		const table = new MemoryTable<Solve>();
		table.replaceAll(solves);
		return {query: table.find.bind(table)};
	}, [solves, revision]);
}

export function useModuleSolveActions(filter?: FilterSolvesOptions) {
	const temporary = useContext(TemporarySolvesContext);
	const deletion = useSolveDeletion(undefined, temporary?.deleteSolve);

	return {
		temporary,
		deletion,
		getLastSolve: () => (temporary ? temporary.solves[0] : fetchLastSolve(filter)),
		toggleDnf: temporary
			? (solve: Solve) => temporary.setPenalty(solve, {dnf: !solve.dnf, plus_two: false})
			: toggleDnfSolveDb,
		togglePlusTwo: temporary
			? (solve: Solve) => temporary.setPenalty(solve, {dnf: false, plus_two: !solve.plus_two})
			: togglePlusTwoSolveDb,
		clearPenalty: temporary
			? (solve: Solve) => temporary.setPenalty(solve, {dnf: false, plus_two: false})
			: setOkSolveDb,
	};
}
