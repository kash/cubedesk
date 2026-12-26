import type {PublishedSolve} from '@/types/solve';
import type {PublicUserAccount} from '@/types/user';

export interface TopSolve {
	id: string;
	time: number;
	event_type: string;
	created_at: Date;
	solve?: PublishedSolve;
	user?: PublicUserAccount;
}

export interface TopAverage {
	id: string;
	time: number;
	event_type: string;
	created_at: Date;
	solve_1: PublishedSolve;
	solve_2: PublishedSolve;
	solve_3: PublishedSolve;
	solve_4: PublishedSolve;
	solve_5: PublishedSolve;
	user?: PublicUserAccount;
}
