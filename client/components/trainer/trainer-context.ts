import {TrainerAlgorithmExtended} from '@/db/trainer/init';
import {createContext, useContext} from 'react';

export type TrainerView = 'grid' | 'list';

export interface ITrainerContext {
	view: TrainerView;
	solveCounts?: Map<string, number>;
	trainCase: (algo: TrainerAlgorithmExtended) => void;
	trainCases: (algos: TrainerAlgorithmExtended[]) => void;
}

export const TrainerContext = createContext<ITrainerContext | null>(null);

export function useTrainerContext(): ITrainerContext {
	const ctx = useContext(TrainerContext);
	if (!ctx) {
		throw new Error('useTrainerContext must be used within TrainerContext.Provider');
	}
	return ctx;
}
