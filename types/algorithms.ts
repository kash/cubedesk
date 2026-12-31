import type {
	AlgorithmFavorite,
	AlgorithmLearningState,
	AlgorithmOverride,
	AlgorithmProgress,
	AlgorithmSolution,
	CustomAlgorithm,
	Prisma,
} from '@/generated/prisma/client';
import {Serialized} from '@/types/serialized';
import {publicUserSelect} from '@/types/user';

export type {
	AlgorithmOverride,
	CustomAlgorithm,
	AlgorithmFavorite,
	AlgorithmLearningState,
	AlgorithmProgress,
	AlgorithmSolution,
};

export type AlgorithmProgressRecord = Pick<AlgorithmProgress, 'cube_key' | 'learning_state'>;

export type AlgorithmUserSolution = Pick<AlgorithmSolution, 'id' | 'cube_key' | 'solution'>;

export const customAlgorithmInclude = {
	user: {
		select: publicUserSelect,
	},
	copy_of: {
		include: {
			user: {
				select: publicUserSelect,
			},
		},
	},
} satisfies Prisma.CustomAlgorithmInclude;

export type CustomAlgorithmWithUser = Prisma.CustomAlgorithmGetPayload<{
	include: typeof customAlgorithmInclude;
}>;

export type CustomAlgorithmInput = {
	solution: string;
	colors?: string | null;
	event_type: string;
	group_name?: string | null;
	scrambles?: string | null;
	alt_solutions?: string | null;
	// three_d is a non-nullable column; null is not accepted
	three_d?: boolean;
	name: string;
	description?: string | null;
};

export type AlgorithmOverrideInput = {
	rotate?: number | null;
	solution?: string | null;
	cube_key?: string | null;
	name?: string | null;
	scrambles?: string | null;
};

// Shape of records in the client's in-memory algorithm table, which mixes
// Built-in algorithms (Algorithm) with the user's custom cases
// (serialized CustomAlgorithmWithUser rows over tRPC) — fields that only one
// source provides are optional.
export type AlgorithmRecord = {
	id: string;
	name: string;
	event_type: string;
	algo_type: string;
	colors?: string | null;
	group_name?: string | null;
	solution?: string | null;
	scrambles?: string | null;
	rotate?: number | null;
	popular_solutions?: string[];
	// Built-in catalog fields
	active?: boolean;
	img_link?: string;
	subgroup_name?: string;
	sort_order?: number;
	// Custom algorithm fields
	key?: string;
	user_id?: string;
	user?: Serialized<CustomAlgorithmWithUser>['user'];
	copy_of?: Serialized<CustomAlgorithmWithUser>['copy_of'];
	copy_of_id?: string | null;
	private?: boolean;
	description?: string | null;
	downloaded?: boolean;
	three_d?: boolean;
	alt_solutions?: string | null;
	created_at?: string;
};

// The public algorithm payload omits database timestamps.
export type Algorithm = import('@/shared/algorithms/catalog').CatalogAlgorithm & {
	popular_solutions?: string[];
};
