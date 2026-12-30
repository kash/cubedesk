import {fetchSolves, FilterSolvesOptions} from '@/db/solves/query';
import {getTimeString} from '@/util/time';

export function getTimeDistro(
	filter: FilterSolvesOptions,
	buckets: number,
	querySolves = fetchSolves,
) {
	const solves = querySolves(
		{
			...filter,
			dnf: false,
			time: {
				$gt: 0,
			},
		},
		{
			sortBy: 'time',
		}
	);

	function roundNumber(num) {
		return Math.floor(num * 100) / 100;
	}

	if (!solves || !solves.length) {
		return [];
	}

	const min = Math.floor(solves[0].time);
	const max = Math.ceil(solves[solves.length - 1].time);

	const bucketSize = roundNumber((max - min) / buckets);
	if (bucketSize === 0) return [{x: getTimeString(min, 0), y: solves.length}];

	let solveStart = 0;
	const data: {x: string; y: number}[] = [];

	function getRangeStr(range: number) {
		let dec = range < 10 || bucketSize < 1 ? 1 : 0;
		if (Math.floor(range) === range) {
			dec = 0;
		}

		return `${getTimeString(range, dec)}`;
	}

	for (let i = 0; i < buckets; i += 1) {
		const bucketMin = min + i * bucketSize;
		const isLastBucket = i === buckets - 1;
		const bucketMax = isLastBucket ? max : bucketMin + bucketSize;

		let freq = 0;
		while (
			solveStart < solves.length &&
			(isLastBucket || solves[solveStart].time < bucketMax)
		) {
			freq += 1;
			solveStart += 1;
		}

		const lowRange = getRangeStr(bucketMin);
		const highRange = getRangeStr(bucketMax);

		data.push({
			x: `${lowRange}-${highRange}`,
			y: freq,
		});
	}

	return data;
}
