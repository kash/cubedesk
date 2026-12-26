import {listQueryPrefix} from '@/components/common/PaginatedList';
import {useQueryClient} from '@tanstack/react-query';

export const REPORT_LIST_ID = 'admin-reports';

export function useRefreshReports() {
	const queryClient = useQueryClient();
	return () => {
		const queryKey = listQueryPrefix(REPORT_LIST_ID);
		queryClient.removeQueries({queryKey, type: 'inactive'});
		return queryClient.invalidateQueries({queryKey});
	};
}
