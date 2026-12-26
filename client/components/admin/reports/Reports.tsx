import {REPORT_LIST_ID} from '@/components/admin/reports/reportList';
import ReportSummary from '@/components/admin/reports/ReportSummary';
import PaginatedList from '@/components/common/PaginatedList';
import {trpc} from '@/util/trpc';
import React from 'react';

export default function Reports() {
	return (
		<div className="mx-auto w-full max-w-[700px]">
			<PaginatedList
				listId={REPORT_LIST_ID}
				pageSize={10}
				fetchData={({page, pageSize}) => trpc.report.list.query({page, pageSize})}
				getItemRow={(summary) => (
					<ReportSummary key={summary.user.id} reportSummary={summary} />
				)}
				emptyText="No reports to review"
			/>
		</div>
	);
}
