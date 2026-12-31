import {resetAlgorithmDb} from '@/db/algorithms/init';
import {toggleAlgorithmFavorite} from '@/db/algorithms/operations';
import {fetchAlgorithmById} from '@/db/algorithms/query';
import {trpc} from '@/util/trpc';
import {cleanAlgorithm} from './clean';

jest.mock('@/util/trpc', () => ({
	trpc: {
		algorithms: {
			createFavorite: {mutate: jest.fn().mockResolvedValue({})},
			deleteFavorite: {mutate: jest.fn().mockResolvedValue({})},
		},
	},
}));

beforeEach(() => {
	jest.clearAllMocks();
});

it.each([false, true])('toggles favorite=%s after reloading saved overrides', (favorite) => {
	// listAlgorithmOverrides returns full database rows, including the override's own ID.
	const savedOverride = {
		id: 'override-id',
		cube_key: 'case-id',
		user_id: 'user-id',
		created_at: '2026-09-08T00:00:00.000Z',
		name: 'Edited case',
		solution: "R U R'",
		rotate: 90,
		scrambles: '',
	};
	const algo = resetAlgorithmDb().insert({
		id: 'case-id',
		name: 'Original case',
		event_type: '333',
		algo_type: 'OLL',
		favorite,
		overrides: savedOverride,
		learning_state: 'not_started',
		user_solutions: [],
	});
	const clean = cleanAlgorithm(algo);

	expect(clean).toMatchObject({
		id: 'case-id',
		name: 'Edited case',
		solution: "R U R'",
		rotate: 90,
	});
	toggleAlgorithmFavorite(clean);
	expect(fetchAlgorithmById('case-id')?.favorite).toBe(!favorite);
	const mutation = favorite ? trpc.algorithms.deleteFavorite : trpc.algorithms.createFavorite;
	expect(mutation.mutate).toHaveBeenCalledWith({cubeKey: 'case-id'});
});
