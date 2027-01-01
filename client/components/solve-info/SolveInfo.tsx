import {copyText} from '@/components/common/CopyText';
import Loading from '@/components/common/Loading';
import DeleteSolveDialog, {useSolveDeletion} from '@/components/solve-info/DeleteSolveDialog';
import NotesInfo from '@/components/solve-info/NotesInfo';
import {useReplay} from '@/components/solve-info/replay/replay';
import SolutionInfo from '@/components/solve-info/SolutionInfo';
import SolveDetails from '@/components/solve-info/SolveDetails';
import StatsInfo from '@/components/solve-info/stats-info/StatsInfo';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Tooltip} from '@/components/ui/tooltip';
import {toggleDnfSolveDb, togglePlusTwoSolveDb} from '@/db/solves/operations';
import {fetchSolve} from '@/db/solves/query';
import {updateSolveDb} from '@/db/solves/update';
import {Solve} from '@/types/solve';
import {api} from '@/util/api';
import {useOnline} from '@/util/hooks/useOnline';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {isSmartCubeEvent} from '@/util/smart-cube/puzzle';
import {getTimeString} from '@/util/time';
import {toastError, toastSuccess} from '@/util/toast';
import {Bluetooth, LinkSimple} from 'phosphor-react';
import React from 'react';
import SmartSolve from './smart/SmartSolve';

interface Props {
	onComplete?: () => void;
	solveId: string;
	solve?: Solve;
	disabled?: boolean;
	localOnly?: boolean;
}

export default function SolveInfo(props: Props) {
	const {solveId, disabled, onComplete} = props;
	const deletion = useSolveDeletion(onComplete);

	useSolveDb();
	const dbSolve = props.localOnly ? null : fetchSolve(solveId);
	const localSolve = dbSolve ?? props.solve;
	const demoSolve = props.localOnly || localSolve?.demo_mode;
	const online = useOnline();
	const details = api.solve.get.useQuery(
		{id: solveId},
		{enabled: !demoSolve && online, retry: false, refetchOnWindowFocus: false, gcTime: 0},
	);
	const solve = details.data ? {...details.data, ...localSolve} : localSolve;
	const user = solve?.user;
	const replay = useReplay(
		solve?.event_type,
		solve?.scramble,
		solve?.is_smart_cube ? (solve.smart_turns ?? details.data?.smart_turns) : null,
	);
	const share = api.solve.share.useMutation();

	async function copyShareLink() {
		try {
			const existingCode = share.variables?.id === solveId ? share.data : null;
			const code =
				solve?.share_code ?? existingCode ?? (await share.mutateAsync({id: solveId}));
			if (await copyText(window.location.origin + '/solve/' + code)) {
				toastSuccess('Share link copied');
			}
		} catch (error) {
			toastError(error);
		}
	}

	function togglePlusTwo() {
		if (dbSolve) {
			togglePlusTwoSolveDb(dbSolve);
		}
	}

	function toggleDnf() {
		if (dbSolve) {
			toggleDnfSolveDb(dbSolve);
		}
	}

	function deleteSolve() {
		if (dbSolve) {
			deletion.requestDelete(dbSolve);
		}
	}

	if (!localSolve && details.isLoading) {
		return (
			<div className="relative pt-5">
				<Loading />
			</div>
		);
	}

	if (!localSolve && details.isError) {
		return (
			<div className="text-text flex flex-col items-center gap-4 py-8">
				<p>Could not load this solve. Please try again.</p>
				<Button variant="secondary" onClick={() => details.refetch()}>
					{'Try again'}
				</Button>
			</div>
		);
	}

	if (!solve) return null;

	const eventType = solve.event_type ?? '';
	const isSmartCube = solve.is_smart_cube;
	const normalized = {...solve, event_type: eventType, scramble: solve.scramble ?? ''};
	const canEdit = !disabled && !!dbSolve;
	const shareLink = !demoSolve && online && (
		<Tooltip title="Copy share link">
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label="Copy share link"
				onClick={copyShareLink}
				disabled={share.isPending}
			>
				<LinkSimple weight="bold" />
			</Button>
		</Tooltip>
	);

	const loadingReplay =
		details.isLoading && isSmartCube && !solve.smart_turns && isSmartCubeEvent(eventType);
	if (replay || loadingReplay) {
		return (
			<>
				<SmartSolve
					solve={normalized}
					replay={replay}
					loadingSteps={
						details.isLoading &&
						eventType === '333' &&
						!solve.source_solve_id &&
						!solve.solve_method_steps?.length
					}
					localOnly={props.localOnly}
					onClose={onComplete}
					shareLink={shareLink}
					actions={canEdit ? {togglePlusTwo, toggleDnf, deleteSolve} : undefined}
				/>
				<DeleteSolveDialog {...deletion.dialogProps} />
			</>
		);
	}

	return (
		<>
			<SolveDetails
				solve={normalized}
				user={demoSolve ? undefined : user}
				shareLink={shareLink}
				actions={
					canEdit
						? {
								deleteSolve,
								setPenalty: (penalty) =>
									void updateSolveDb({...dbSolve, ...penalty}, penalty),
							}
						: undefined
				}
			>
				{solve.source_solve_id && (
					<p className="text-text/70 mb-4 text-center text-sm">
						Recorded during a 3×3 smart cube solve
					</p>
				)}
				{solve.phase_splits_ms?.length && solve.raw_time != null ? (
					<div className="text-text/75 mb-4 text-center text-sm tabular-nums">
						Phases{' '}
						{[...solve.phase_splits_ms, Math.round(solve.raw_time * 1000)]
							.map((end, i, times) =>
								getTimeString((end - (times[i - 1] ?? 0)) / 1000, 3),
							)
							.join(' + ')}
					</div>
				) : null}
				{isSmartCube && (
					<div className="mb-6 flex flex-col gap-6">
						<Badge className="self-center" variant="info" title="Smart cube">
							{solve.smart_device?.name}
							<Bluetooth />
						</Badge>
						{solve.smart_stats && (
							<>
								<SolutionInfo solve={normalized} />
								<StatsInfo solve={normalized} />
							</>
						)}
					</div>
				)}
				{(canEdit || normalized.notes) && (
					<NotesInfo solve={normalized} readOnly={!canEdit} inline />
				)}
			</SolveDetails>
			<DeleteSolveDialog {...deletion.dialogProps} />
		</>
	);
}
