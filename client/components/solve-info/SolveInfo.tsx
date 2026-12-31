import Avatar from '@/components/common/avatar/Avatar';
import {copyText} from '@/components/common/CopyText';
import Loading from '@/components/common/Loading';
import DeleteSolveDialog, {useSolveDeletion} from '@/components/solve-info/DeleteSolveDialog';
import NotesInfo from '@/components/solve-info/NotesInfo';
import {useReplay} from '@/components/solve-info/replay/replay';
import ScrambleInfo from '@/components/solve-info/ScrambleInfo';
import SolutionInfo from '@/components/solve-info/SolutionInfo';
import StatsInfo from '@/components/solve-info/stats-info/StatsInfo';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {toggleDnfSolveDb, togglePlusTwoSolveDb} from '@/db/solves/operations';
import {fetchSolve} from '@/db/solves/query';
import {updateSolveDb} from '@/db/solves/update';
import {Solve} from '@/types/solve';
import {api} from '@/util/api';
import {cn} from '@/util/cn';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {getFullFormattedDate} from '@/util/dates';
import {useOnline} from '@/util/hooks/useOnline';
import {useSettings} from '@/util/hooks/useSettings';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {getTimeString} from '@/util/time';
import {toastError, toastSuccess} from '@/util/toast';
import {Bluetooth, Copy, Cube} from 'phosphor-react';
import React, {ReactNode, useState} from 'react';
import SmartSolve from './smart/SmartSolve';

interface Props {
	onComplete?: () => void;
	solveId: string;
	solve?: Solve;
	disabled?: boolean;
	localOnly?: boolean;
}

export default function SolveInfo(props: Props) {
	const [selected, setSelected] = useState<Solve>();
	const solveId = selected?.id ?? props.solveId;
	return (
		<OwnedSolve
			key={solveId}
			{...props}
			solveId={solveId}
			solve={selected ?? props.solve}
			onSelect={setSelected}
		/>
	);
}

function OwnedSolve(props: Props & {onSelect: (solve: Solve) => void}) {
	const {solveId, disabled, onComplete} = props;
	const deletion = useSolveDeletion(onComplete);
	const timerFontFamily = useSettings('timer_font_family');

	const [editingScramble, setEditingScramble] = useState<string | null>(null);
	const editMode = editingScramble !== null;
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
		editingScramble ?? solve?.scramble,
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

	function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
		if (!dbSolve) {
			return;
		}

		updateSolveDb(dbSolve, {
			[e.target.name]: e.target.value,
		});
	}

	function toggleEditMode() {
		if (editMode && !demoSolve && online) {
			void details.refetch();
		}

		setEditingScramble(editMode ? null : (solve?.scramble ?? ''));
	}

	if (
		(!localSolve || (localSolve.is_smart_cube && !localSolve.smart_turns)) &&
		!details.data &&
		details.isFetching
	) {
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

	const effSolve = dbSolve || solve;
	if (!effSolve || !solve) {
		return null;
	}

	const plusTwo = effSolve.plus_two;
	const dnf = effSolve.dnf;
	const eventType = solve.event_type ?? '';
	const endedAt = new Date(Number(solve.ended_at));
	const isSmartCube = solve.is_smart_cube;
	const smartDevice = solve.smart_device;

	const time = getTimeString(effSolve.time);

	const childBody = {
		editMode,
		solve: {...solve, event_type: eventType, scramble: solve.scramble ?? ''},
		handleChange,
	};

	if (replay) {
		return (
			<>
				<SmartSolve
					solve={childBody.solve}
					replay={replay}
					onSelect={props.localOnly ? undefined : props.onSelect}
					onClose={onComplete}
					onShare={!demoSolve && online ? copyShareLink : undefined}
					sharing={share.isPending}
					actions={
						!disabled && dbSolve
							? {
									togglePlusTwo,
									toggleDnf,
									deleteSolve,
									handleChange,
									toggleEditMode,
									editMode,
								}
							: undefined
					}
				/>
				<DeleteSolveDialog {...deletion.dialogProps} />
			</>
		);
	}

	let editButton: ReactNode = (
		<Button variant={editMode ? 'default' : 'secondary'} onClick={toggleEditMode}>
			{editMode ? 'Save' : 'Edit'}
		</Button>
	);

	let plusTwoButton: ReactNode = (
		<Button
			variant="secondary"
			aria-pressed={plusTwo}
			className={cn({'text-warning': plusTwo})}
			disabled={disabled}
			onClick={togglePlusTwo}
		>
			{'+2'}
		</Button>
	);
	let dnfButton: ReactNode = (
		<Button
			variant="secondary"
			aria-pressed={dnf}
			className={cn({'text-error': dnf})}
			disabled={disabled}
			onClick={toggleDnf}
		>
			{'DNF'}
		</Button>
	);
	let deleteButton: ReactNode = (
		<Button variant="secondary" title="Delete solve" onClick={deleteSolve}>
			{'Delete'}
		</Button>
	);

	if (disabled || props.localOnly) {
		deleteButton = null;
		editButton = null;
		plusTwoButton = null;
		dnfButton = null;

		if (plusTwo) {
			plusTwoButton = (
				<Badge size="button" variant="warning">
					+2
				</Badge>
			);
		}
		if (dnf) {
			dnfButton = (
				<Badge size="button" variant="destructive">
					DNF
				</Badge>
			);
		}
	}

	const shareLink = !demoSolve && online && (
		<Button variant="secondary" onClick={copyShareLink} disabled={share.isPending}>
			Share Link
			<Copy weight="bold" aria-hidden="true" />
		</Button>
	);

	const eventTypeInfo = getEventTypeInfoById(eventType);

	return (
		<>
			<div className="relative pt-5">
				<div className="absolute top-0 right-[45px] flex w-[calc(100%_-_45px)] flex-row items-center justify-between">
					<div className="flex flex-row gap-2.5">{shareLink}</div>
					<div className="flex flex-row gap-2.5">
						{deleteButton}
						{editButton}
					</div>
				</div>
				<div>
					<h2
						className="text-text mt-5 mb-0 w-full text-center text-[4.3rem] font-medium"
						style={{fontFamily: timerFontFamily + ', monospace'}}
					>
						{time}
					</h2>
					{solve.source_solve_id && (
						<p className="text-text/70 text-center text-sm">
							Recorded during a 3×3 smart cube solve
						</p>
					)}
					{solve.phase_splits_ms?.length && solve.raw_time != null ? (
						<div className="text-text/75 text-center text-sm tabular-nums">
							Phases{' '}
							{[...solve.phase_splits_ms, Math.round(solve.raw_time * 1000)]
								.map((end, i, times) =>
									getTimeString((end - (times[i - 1] ?? 0)) / 1000, 3),
								)
								.join(' + ')}
						</div>
					) : null}
					<div className="border-button mx-auto mt-5 mb-[25px] flex w-full flex-col items-center border-b-2 pb-[25px]">
						{!demoSolve && user && <Avatar small user={user} hideBadges />}
						<div className="mt-[15px] flex flex-row items-center gap-2.5">
							{isSmartCube ? (
								<Badge size="button" variant="info" title="Smart cube">
									{smartDevice?.name}
									<Bluetooth />
								</Badge>
							) : null}

							<Badge variant="secondary" size="button">
								{eventTypeInfo?.name ?? eventType}
								<Cube weight="bold" />
							</Badge>
							{plusTwoButton}
							{dnfButton}
						</div>
						<div className="w-full pt-5">
							<span className="text-text/60 m-auto table text-sm">
								{getFullFormattedDate(endedAt)}
							</span>
						</div>
					</div>
					<div className="flex flex-col gap-6">
						<ScrambleInfo {...childBody} />
						{isSmartCube && solve.smart_stats && (
							<>
								<SolutionInfo {...childBody} />
								<StatsInfo {...childBody} />
							</>
						)}
						<section className="border-button border-t pt-4">
							<h3 className="mb-2 font-medium">Notes</h3>
							<NotesInfo {...childBody} />
						</section>
					</div>
				</div>
			</div>
			<DeleteSolveDialog {...deletion.dialogProps} />
		</>
	);
}
