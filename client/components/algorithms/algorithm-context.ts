import {AlgorithmWithProgress} from '@/db/algorithms/init';
import {createContext, useContext} from 'react';

export type AlgorithmView = 'grid' | 'list';

export interface IAlgorithmContext {
	view: AlgorithmView;
	solveCounts?: Map<string, number>;
	drillCase: (algo: AlgorithmWithProgress) => void;
	drillCases: (algos: AlgorithmWithProgress[]) => void;
}

export const AlgorithmContext = createContext<IAlgorithmContext | null>(null);

export function useAlgorithmContext(): IAlgorithmContext {
	const ctx = useContext(AlgorithmContext);
	if (!ctx) {
		throw new Error('useAlgorithmContext must be used within AlgorithmContext.Provider');
	}
	return ctx;
}
