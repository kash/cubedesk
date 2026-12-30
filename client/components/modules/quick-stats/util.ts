import {getStore} from '@/components/store';
import {FilterSolvesOptions} from '@/db/solves/query';
import {getCurrentAverage} from '@/db/solves/stats/solves/average/average';
import {getAveragePB, getBestAverage} from '@/db/solves/stats/solves/average/average-pb';
import {getAverage} from '@/db/solves/stats/solves/average/get-average';
import {SolveStat, SolveStatInput} from '@/db/solves/stats/solves/caching';
import {getSinglePB} from '@/db/solves/stats/solves/single/single-pb';
import {getWorstTime} from '@/db/solves/stats/solves/single/single-worst';
import {Solve} from '@/types/solve';
import {StatsModuleBlock} from '@/types/stats-module';
import {getEventTypeInfo} from '@/util/cubes/util';
import {trpc} from '@/util/trpc';

export const STATS_GRID_SIZE = 4;

export function getStatsBlockValueFromSolves(
	{statType, sortBy, averageCount}: StatsModuleBlock,
	solves: Solve[],
): SolveStatInput | null {
	if (statType === 'single') {
		let selected: Solve | undefined;
		for (const solve of solves) {
			if (solve.dnf || solve.time <= 0) continue;
			if (
				!selected ||
				(sortBy === 'worst' ? solve.time > selected.time : solve.time < selected.time)
			) {
				selected = solve;
			}
		}
		return selected ? {time: selected.time, solve: selected, solves: [selected]} : null;
	}

	if (sortBy === 'best') return getBestAverage(solves, averageCount);
	if (solves.length < Math.max(3, averageCount)) return null;
	const recent = averageCount > 0 ? solves.slice(0, averageCount) : solves;
	return {time: getAverage(recent), solves: recent};
}

export function getStatsBlockDescription(statsOptions: StatsModuleBlock, filterOptions: FilterSolvesOptions = {}) {
	const solvesFilter = {...filterOptions};
	const description: string[] = [];

	if (statsOptions.sortBy === 'worst' && statsOptions.statType === 'single') {
		description.push('worst');
	} else if (statsOptions.sortBy === 'best') {
		description.push('best');
	} else if (statsOptions.sortBy === 'current') {
		description.push('current');
	}

	if (statsOptions.session) {
		description.push('session');
	}

	if (solvesFilter?.event_type) {
		const eventType = solvesFilter.event_type as string;

		const ct = getEventTypeInfo(eventType);
		description.push(ct?.name ?? eventType);
	}

	if (statsOptions.statType === 'average') {
		description.push('average');

		if (statsOptions.averageCount) {
			description.push(`of ${statsOptions.averageCount}`);
		}
	} else {
		description.push('solve');
	}

	return description.join(' ');
}

export function getStatsBlockValueFromFilter(
	statsOptions: StatsModuleBlock,
	filterOptions: FilterSolvesOptions = {},
	currentSessionId?: string
): SolveStat | null {
	const solvesFilter = {...filterOptions};
	if (statsOptions.session) {
		solvesFilter.session_id = currentSessionId;
	} else {
		delete solvesFilter.session_id;
	}

	let outputStat: SolveStat | null = null;

	if (statsOptions.statType === 'single') {
		if (statsOptions.sortBy === 'worst') {
			outputStat = getWorstTime(solvesFilter);
		} else {
			outputStat = getSinglePB(solvesFilter);
		}
	}

	if (statsOptions.statType === 'average') {
		if (statsOptions.sortBy === 'best') {
			outputStat = getAveragePB(solvesFilter, statsOptions.averageCount);
		} else {
			outputStat = getCurrentAverage(solvesFilter, statsOptions.averageCount);
		}
	}

	return outputStat;
}

export async function saveStatsModuleBlocks() {
	const store = getStore();
	const me = store.getState().account?.me;
	const blocks = store.getState().stats.blocks;

	if (!me) {
		return;
	}

	await trpc.stats.updateModuleBlocks.mutate({
		blocks,
	});
}

export function getQuickStatsGridSizes(blockCount: number) {
	// First number is col span, second number is row span
	const blockSizes: [number, number][] = [];
	const totalGridSize = STATS_GRID_SIZE * STATS_GRID_SIZE;

	let currentGridSize = 0;
	for (let i = 0; i < blockCount; i++) {
		currentGridSize += 1;
		blockSizes.push([1, 1]);
	}

	const halfGridSize = STATS_GRID_SIZE / 2;
	let currentIndex = 0;

	while (currentGridSize < totalGridSize) {
		const cols = blockSizes[currentIndex][0];
		const rows = blockSizes[currentIndex][1];
		const area = cols * rows;

		let newRows = rows;
		let newCols = cols;

		if (halfGridSize > cols) {
			newCols = halfGridSize;
		} else if (halfGridSize > rows) {
			newRows = halfGridSize;
		} else if (STATS_GRID_SIZE > cols) {
			newCols = STATS_GRID_SIZE;
		} else if (STATS_GRID_SIZE > rows) {
			newRows = STATS_GRID_SIZE;
		}

		const newArea = newCols * newRows;
		const areaAdded = newArea - area;

		blockSizes[currentIndex] = [newCols, newRows];
		currentGridSize += areaAdded;
		currentIndex++;

		if (currentIndex >= blockCount) {
			currentIndex = 0;
		}
	}

	return blockSizes;
}
