import Empty from '@/components/common/Empty';
import BarGraph from '@/components/modules/bar-graph/BarGraph';
import {useModuleSolveSource} from '@/components/modules/solve-source';
import {FilterSolvesOptions} from '@/db/solves/query';
import {getSolveCountByDateData} from '@/db/solves/stats/consistency';
import React, {useMemo} from 'react';

interface Props {
	days: number;
	filterOptions: FilterSolvesOptions;
}

export default function SolvesPerDay(props: Props) {
	const {days, filterOptions} = props;

	const source = useModuleSolveSource();

	const memoData = useMemo(() => {
		const endDate = new Date();
		const startDate = new Date();
		startDate.setDate(startDate.getDate() - days);
		return getSolveCountByDateData(
			{
				...filterOptions,
				started_at: startDate.getTime(),
				ended_at: endDate.getTime(),
			},
			source.query,
		);
	}, [filterOptions, days, source]);

	if (!memoData.some((day) => day.y > 0)) {
		return <Empty text="No solves in this period" centered />;
	}

	return <BarGraph data={memoData} />;
}
