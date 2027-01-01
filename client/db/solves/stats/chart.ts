import {fetchSolves, FilterSolvesOptions} from '@/db/solves/query';
import {forEachWindowAverage} from '@/db/solves/stats/solves/average/sliding';

const CHART_BUCKET_SIZE = 50;

export function getChartData(filter: FilterSolvesOptions, querySolves = fetchSolves) {
	const solves = querySolves(
		{
			...filter,
			dnf: false,
			time: {
				$gt: 0,
			},
		},
		{
			sortBy: 'started_at',
		},
	);

	const data: {index: number; value: number; timestamp: number | null}[] = [];
	let index = 0;

	const buckets = Math.floor(solves.length / CHART_BUCKET_SIZE);
	let runningTotal = 0;
	let bucketSize = 0;

	for (const [solveIndex, solve] of solves.entries()) {
		const time = solve.time;

		bucketSize += 1;
		runningTotal += time;

		if (bucketSize < buckets && solveIndex < solves.length - 1) {
			continue;
		}

		data.push({
			index,
			value: runningTotal / bucketSize,
			timestamp: solve.started_at,
		});

		runningTotal = 0;
		bucketSize = 0;
		index += 1;
	}

	return data;
}

export function getRunningAverageData(times: number[], count: number) {
	const values: number[] = [];
	let bestIndex = -1;
	let high = 0;

	forEachWindowAverage(times, count, (average, start) => {
		values.push(average);
		if (average <= 0) return;

		if (bestIndex === -1 || average < values[bestIndex]) bestIndex = start;
		high = Math.max(high, average);
	});

	return {size: count, values, bestIndex, high};
}

export function groupRunningAverages(
	{values, bestIndex}: ReturnType<typeof getRunningAverageData>,
	groupSize: number,
) {
	const points: {index: number; value: number}[] = [];
	let sum = 0;
	let count = 0;

	for (let i = 0; i < values.length; i++) {
		const value = values[i];
		const start = i === 0 || values[i - 1] <= 0;
		const end = i === values.length - 1 || values[i + 1] <= 0;
		const keep = start || end || i === bestIndex || value <= 0;
		if (count > 0 && (keep || count === groupSize)) {
			points.push({index: i - (count + 1) / 2, value: sum / count});
			sum = 0;
			count = 0;
		}
		if (keep) {
			points.push({index: i, value});
		} else {
			sum += value;
			count++;
		}
	}

	return points;
}
