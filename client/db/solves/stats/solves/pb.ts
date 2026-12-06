import {getSolveSyncState} from '@/db/persist/sync-status';
import {checkForAveragePBUpdate} from '@/db/solves/stats/solves/cache/average-cache';
import {checkForSinglePB} from '@/db/solves/stats/solves/cache/single-cache';
import {SolveChange} from '@/db/solves/stats/solves/caching';
import {Solve} from '@/types/solve';
import {emitEvent} from '@/util/event_handler';
import {stableStringify} from '@/util/stable_stringify';

export function checkForPB(solve: Solve, change: SolveChange) {
	const updatedSinglePbs = checkForSinglePB(solve);
	const updatedAvgPbs = checkForAveragePBUpdate(solve, change);

	// Disqualify items that don't qualify for confetti
	if (!solve.from_timer || change.type !== 'create' || getSolveSyncState() !== 'idle') {
		return;
	}

	const eventType = solve.event_type;

	// We only want PBs that are for this event type
	const pbFilter = stableStringify({
		event_type: eventType,
		from_timer: true,
	});

	const isAvgPb = updatedAvgPbs.some(
		(pb) => pb.averageCount === 5 && stableStringify(pb.filterOptions) === pbFilter,
	);
	const isSinglePb = updatedSinglePbs.some((pb) => stableStringify(pb.filterOptions) === pbFilter);

	if (isSinglePb && isAvgPb) {
		emitEvent('singleAndAvgPbEvent', eventType);
	} else if (isSinglePb) {
		emitEvent('singlePbEvent', eventType);
	} else if (isAvgPb) {
		emitEvent('avgPbEvent', eventType);
	}
}
