import {getPrisma} from '@/server/database';
import {fetchAlgorithms} from '@/server/models/algorithms/fetch';

jest.mock('@/server/database', () => ({getPrisma: jest.fn()}));

const state = jest.fn();
const findMany = jest.fn();
beforeEach(() => {
	jest.clearAllMocks();
	(getPrisma as jest.Mock).mockReturnValue({
		algorithmCatalogState: {findUnique: state},
		algorithm: {findMany},
	});
});

test('groups legacy ZBLL sets in the published catalog without changing case IDs', async () => {
	state.mockResolvedValue({initialized_at: new Date()});
	findMany.mockResolvedValue([
		{id: '333_zbll_t_1', name: '1', event_type: '333', algo_type: 'ZBLL-T', active: true},
	]);
	expect(await fetchAlgorithms()).toEqual([
		expect.objectContaining({id: '333_zbll_t_1', algo_type: 'ZBLL', group_name: 'T'}),
	]);
});

test('returns an empty catalog until the first import or seed', async () => {
	state.mockResolvedValueOnce(null).mockResolvedValueOnce({initialized_at: null});
	expect(await fetchAlgorithms()).toEqual([]);
	expect(await fetchAlgorithms()).toEqual([]);
	expect(findMany).not.toHaveBeenCalled();
});

test('reads only published rows and surfaces database errors', async () => {
	state.mockResolvedValue({initialized_at: new Date()});
	findMany.mockResolvedValue([]);
	expect(await fetchAlgorithms()).toEqual([]);
	expect(findMany).toHaveBeenCalledWith({where: {active: true}, orderBy: {id: 'asc'}});
	findMany.mockRejectedValue(new Error('PostgreSQL unavailable'));
	await expect(fetchAlgorithms()).rejects.toThrow('PostgreSQL unavailable');
});
