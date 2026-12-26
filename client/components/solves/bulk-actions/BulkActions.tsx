import BulkChangeEventSolvesButton from '@/components/solves/bulk-actions/actions/BulkChangeEvent';
import BulkDeleteSolvesButton from '@/components/solves/bulk-actions/actions/BulkDelete';
import BulkDnfSolvesButton from '@/components/solves/bulk-actions/actions/BulkDnf';
import BulkMoveSolvesButton from '@/components/solves/bulk-actions/actions/BulkMove';
import BulkOkSolvesButton from '@/components/solves/bulk-actions/actions/BulkOk';
import BulkPlusTwoSolvesButton from '@/components/solves/bulk-actions/actions/BulkPlusTwo';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogHeader, DialogTrigger} from '@/components/ui/dialog';
import {fetchSolveCount, fetchSolves, FilterSolvesOptions} from '@/db/solves/query';
import {MAX_BULK_SOLVES} from '@/shared/request_limits';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {getBasicPlural} from '@/util/strings/plural';
import React, {useState} from 'react';

interface Props {
	filter: FilterSolvesOptions;
}

export default function BulkActions(props: Props) {
	const {filter} = props;

	const [open, setOpen] = useState(false);
	useSolveDb();

	const count = fetchSolveCount(filter);
	const tooMany = count > MAX_BULK_SOLVES;
	const disabled = count === 0 || tooMany;
	const solves = open && !disabled ? fetchSolves(filter) : [];

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<Button variant="outline" disabled={count === 0}>
					Bulk actions
				</Button>
			</DialogTrigger>
			<DialogContent width={420}>
				<DialogHeader
					title="Bulk actions"
					description={
						tooMany
							? `Filter your selection to ${MAX_BULK_SOLVES.toLocaleString()} solves or fewer.`
							: `Apply to ${getBasicPlural(count, 'solve')}`
					}
				/>
				<div className="grid grid-cols-2 gap-2">
					<BulkDeleteSolvesButton solves={solves} disabled={disabled} />
					<BulkMoveSolvesButton solves={solves} disabled={disabled} />
					<BulkChangeEventSolvesButton solves={solves} disabled={disabled} />
					<BulkPlusTwoSolvesButton solves={solves} disabled={disabled} />
					<BulkDnfSolvesButton solves={solves} disabled={disabled} />
					<BulkOkSolvesButton solves={solves} disabled={disabled} />
				</div>
			</DialogContent>
		</Dialog>
	);
}
