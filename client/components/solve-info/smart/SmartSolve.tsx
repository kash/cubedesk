import CopyText from '@/components/common/CopyText';
import NotesInfo from '@/components/solve-info/NotesInfo';
import {setTimerParams} from '@/components/timer/helpers/params';
import {Button} from '@/components/ui/button';
import {fetchSessionById} from '@/db/sessions/query';
import {getSetting} from '@/db/settings/query';
import {setEventType} from '@/db/settings/update';
import {fetchSolves} from '@/db/solves/query';
import {Solve, SolveAnalysis, SolveMethod, SolverMove, SolveSummary} from '@/types/solve';
import {api} from '@/util/api';
import {cn} from '@/util/cn';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useOnline} from '@/util/hooks/useOnline';
import {useSettings} from '@/util/hooks/useSettings';
import {useTheme} from '@/util/hooks/useTheme';
import {getTimerStore} from '@/util/store/getTimer';
import {getTimeString} from '@/util/time';
import {toastError} from '@/util/toast';
import {ArrowCounterClockwise, Bluetooth, Cube, Note, Trash} from 'phosphor-react';
import React, {useCallback, useMemo, useRef} from 'react';
import {useHistory} from 'react-router-dom';
import {Replay} from '../replay/replay';
import ReplayCube from '../replay/ReplayCube';
import {usePlayback} from '../replay/usePlayback';
import {MoveTicker, PlaybackControls} from './PlaybackControls';
import SpeedGraph from './SpeedGraph';
import StepComparison from './StepComparison';
import {getSteps, getTimeline, Timeline} from './timeline';

interface Props {
	solve: SolveAnalysis &
		SolveSummary &
		Pick<
			Solve,
			'id' | 'session_id' | 'notes' | 'demo_mode' | 'source_solve_id' | 'phase_splits_ms'
		> & {smart_device?: {name: string | null} | null};
	replay: Replay;
	localOnly?: boolean;
	onClose?: () => void;
	shareLink: React.ReactNode;
	actions?: {
		togglePlusTwo: () => void;
		toggleDnf: () => void;
		deleteSolve: () => void;
	};
}

function Header({solve, actions, shareLink, localOnly}: Props) {
	const {event_type, id} = solve;
	const session_id = localOnly ? null : solve.session_id;
	const session = session_id && fetchSessionById(session_id);
	const number = useMemo(() => {
		if (!session_id) return null;
		const solves = fetchSolves({session_id, event_type});
		const index = solves.findIndex((s) => s.id === id);
		return index >= 0 ? solves.length - index : null;
	}, [id, session_id, event_type]);
	return (
		<header className="border-tmo-background/10 flex min-h-[calc(62px-var(--trim))] flex-wrap items-center gap-x-3 gap-y-2 border-b py-2 pr-14 pl-6">
			<h2 className="mb-0 text-[17px] font-semibold">Solve{number && ' #' + number}</h2>
			<div className="text-text/80 sm:border-tmo-background/15 flex min-w-0 flex-wrap items-center gap-2 text-sm sm:border-l sm:pl-3">
				<Cube size={17} />
				{getEventTypeInfoById(event_type)?.name ?? event_type}
				{session && <span className="max-w-44 truncate">· {session.name}</span>}
				{solve.ended_at != null && (
					<span className="opacity-80">
						·{' '}
						{new Date(solve.ended_at).toLocaleString(undefined, {
							dateStyle: 'medium',
							timeStyle: 'short',
						})}
					</span>
				)}
			</div>
			<div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
				{actions ? (
					<>
						<Button
							variant="ghost"
							size="sm"
							aria-pressed={solve.plus_two}
							onClick={actions.togglePlusTwo}
							className="aria-pressed:text-warning"
						>
							+2
						</Button>
						<Button
							variant="ghost"
							size="sm"
							aria-pressed={solve.dnf}
							onClick={actions.toggleDnf}
							className="aria-pressed:text-error"
						>
							DNF
						</Button>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label="Delete solve"
							onClick={actions.deleteSolve}
						>
							<Trash />
						</Button>
					</>
				) : (
					<>
						{solve.plus_two && '+2'}
						{solve.dnf && 'DNF'}
					</>
				)}
				{shareLink && (
					<>
						<span className="border-tmo-background/20 mx-1 h-4 border-l" />
						{shareLink}
					</>
				)}
			</div>
		</header>
	);
}

function Stats({solve, timeline}: {solve: Props['solve']; timeline: Timeline}) {
	const {duration, tps, moves, pauses, pauseTime} = timeline;
	const stats = solve.smart_stats;
	const metrics = [
		['Avg. TPS', duration ? (stats?.tps ?? tps).toFixed(2) : '—'],
		['Turns', stats?.turn_count ?? moves.length],
		[
			'Fluency',
			duration ? Math.round(100 * (stats?.fluency ?? 1 - pauseTime / duration)) + '%' : '—',
		],
		['Pauses', stats?.pause_count ?? pauses.length],
		['Paused', (pauseTime / 1000).toFixed(2) + 's'],
		[
			'Inspection',
			solve.inspection_time == null ? '—' : solve.inspection_time.toFixed(2) + 's',
		],
	];
	return (
		<div className="border-tmo-background/10 order-3 flex flex-col justify-center gap-4 border-t px-5 py-4 lg:min-h-[calc(200px-3*var(--trim))] lg:px-0 lg:py-2">
			<dl className="grid grid-cols-3 gap-y-4">
				{metrics.map(([key, value]) => (
					<div key={key}>
						<dt className="text-[13px] opacity-70">{key}</dt>
						<dd className="font-mono text-[18px] font-medium">{value}</dd>
					</div>
				))}
			</dl>
			<div className="mt-2 flex items-center justify-center gap-2 text-center text-sm">
				<Bluetooth className="text-(--speed)" size={17} />
				{solve.smart_device?.name || 'Smart cube'}
			</div>
		</div>
	);
}

function Scramble({solve, actions, onClose}: Pick<Props, 'solve' | 'actions' | 'onClose'>) {
	const history = useHistory();
	function retry() {
		if (getTimerStore('timeStartedAt') || getTimerStore('inInspection'))
			return toastError('Finish the current solve first.');
		if (getSetting('locked_scramble') || getTimerStore('scrambleLocked'))
			return toastError('Unlock the current scramble first.');
		const puzzle = getTimerStore('smartCubePuzzle');
		if (puzzle && puzzle !== solve.event_type)
			return toastError('Switch to a matching smart cube first.');
		if (getSetting('event_type') !== solve.event_type) setEventType(solve.event_type);
		setTimerParams({retryScramble: {scramble: solve.scramble, eventType: solve.event_type}});
		onClose?.();
		if (history.location.pathname !== '/') history.push('/');
	}
	return (
		<section className="order-5 flex flex-col gap-1 px-4 pt-6 pb-[calc(20px-var(--trim))] lg:px-0">
			<div className="flex items-center gap-1.5">
				<h3 className="mb-0 text-base font-semibold tracking-tight">Scramble</h3>
				{solve.scramble && (
					<CopyText
						text={solve.scramble}
						buttonProps={{
							variant: 'ghost',
							size: 'icon-xs',
							title: 'Copy scramble',
							'aria-label': 'Copy scramble',
						}}
					/>
				)}
				{solve.scramble && actions && (
					<Button
						variant="ghost"
						size="xs"
						className="text-tmo-background ml-auto"
						onClick={retry}
					>
						<ArrowCounterClockwise className="size-3.5" weight="bold" />
						Retry
					</Button>
				)}
			</div>
			<p className="text-text/85 mb-0 font-mono text-sm leading-5 wrap-anywhere">
				{solve.scramble || '—'}
			</p>
		</section>
	);
}

export default function SmartSolve(props: Props) {
	const {solve, replay, actions} = props;

	const online = useOnline();
	const theme = useTheme('background_color');
	const timerFont = useSettings('timer_font_family');
	const compare = !props.localOnly && !!solve.session_id && !solve.demo_mode && online;
	const averages = api.solve.smartAverages.useQuery(
		{id: solve.id},
		{enabled: compare, refetchOnWindowFocus: false, retry: false},
	);
	const utils = api.useUtils();
	const {mutate, isPending, variables} = api.solve.setMethod.useMutation({
		onSuccess: (_, {id}) =>
			Promise.all([
				utils.solve.get.invalidate({id}),
				utils.solve.smartAverages.invalidate({id}),
			]),
		onError: (error) => toastError(error),
	});
	const changeMethod = useCallback(
		(method: SolveMethod) => mutate({id: solve.id, method}),
		[mutate, solve.id],
	);
	const steps = useMemo(() => getSteps(solve), [solve]);
	const stats = solve.smart_stats;
	const timeline = useMemo(() => getTimeline(replay, stats?.moves), [replay, stats?.moves]);
	const time = getTimeString(solve.time);

	return (
		<div
			data-smart-solve
			className={cn(
				'font-roboto text-text overflow-hidden rounded-[17px] bg-(--panel) antialiased [--font-mono:"Roboto_Mono",monospace] [--trim:0px] lg:[--trim:clamp(0px,(880px_-_100dvh)/14,11px)]',
				{
					'[--gain:#78daad] [--monitor:#0b0c0e] [--panel:#111112] [--pause:#ffbe73] [--recognition:#ffac5c] [--speed:#86bbff]':
						theme.isDark,
					'[--gain:#087847] [--monitor:#f4f5f8] [--panel:#ffffff] [--pause:#a45400] [--recognition:#b85508] [--speed:#2567b8]':
						!theme.isDark,
				},
			)}
		>
			<Header {...props} />
			<ReplayAnalysis
				replay={replay}
				timeline={timeline}
				steps={steps}
				solverMoves={stats?.moves}
				orientation={stats?.orientation}
				comparison={{
					averages: averages.data?.steps,
					face: stats?.cross_face,
					method: isPending ? variables.method : stats?.method,
					methods: stats?.methods,
					onMethodChange: actions && changeMethod,
					solution: [stats?.orientation, ...timeline.moves].filter(Boolean).join(' '),
				}}
				result={
					<div className="flex min-h-24 flex-col items-center justify-center bg-(--monitor) px-3 py-3 lg:min-h-[calc(121px-2*var(--trim))] lg:px-0 lg:py-1">
						<div
							style={{fontFamily: timerFont + ', monospace'}}
							className={cn('font-medium tracking-[-.045em]', {
								'text-[60px]/[72px] font-semibold': time.length <= 7,
								'text-4xl': time.length > 7,
							})}
						>
							{time}
						</div>
						{solve.source_solve_id && (
							<span className="text-xs opacity-70">Recorded during a 3×3 solve</span>
						)}
						{!!solve.phase_splits_ms?.length && solve.raw_time != null && (
							<span className="text-xs opacity-70">
								Phases{' '}
								{[...solve.phase_splits_ms, Math.round(solve.raw_time * 1000)]
									.map((v, i, a) =>
										getTimeString((v - (a[i - 1] ?? 0)) / 1000, 3),
									)
									.join(' + ')}
							</span>
						)}
					</div>
				}
				scramble={<Scramble solve={solve} actions={actions} onClose={props.onClose} />}
			>
				<Stats solve={solve} timeline={timeline} />
				<section className="border-tmo-background/10 order-6 flex min-h-[calc(109px-var(--trim))] flex-1 flex-col justify-center border-t px-5 py-2 lg:px-0">
					<h3 className="mb-2 flex items-center gap-2 text-sm font-medium">
						<Note size={16} />
						Notes
					</h3>
					<NotesInfo solve={solve} readOnly={!actions} />
				</section>
			</ReplayAnalysis>
		</div>
	);
}

interface AnalysisProps {
	replay: Replay;
	timeline: Timeline;
	steps: ReturnType<typeof getSteps>;
	solverMoves?: SolverMove[] | null;
	orientation?: string | null;
	comparison: Omit<React.ComponentProps<typeof StepComparison>, 'active' | 'steps' | 'onSeek'>;
	result: React.ReactNode;
	scramble: React.ReactNode;
	children: React.ReactNode;
}

function ReplayAnalysis({
	replay,
	timeline,
	steps,
	solverMoves,
	orientation,
	comparison,
	result,
	scramble,
	children,
}: AnalysisProps) {
	const player = usePlayback(replay);
	const monitor = useRef<HTMLDivElement>(null);
	const {seek} = player;
	const selectStep = useCallback(
		(start: number) => {
			seek(start);
			const cube = monitor.current;
			if (cube && cube.getBoundingClientRect().top < 0) cube.scrollIntoView({block: 'start'});
		},
		[seek],
	);
	const stages = useMemo(() => steps.filter((s) => s.end > s.start), [steps]);
	const stageIndex = stages.findLastIndex((s) => s.start <= player.elapsed);
	const active = stages[stageIndex];
	const stops = solverMoves?.length ? timeline.turnEnds : null;
	function move(direction: number) {
		const {current, next, finished, step} = player;
		if (direction === 1 && !finished) step(stops?.find((stop) => stop >= next) ?? next);
		if (direction === -1 && current) {
			step(stops ? (stops.findLast((stop) => stop < current) ?? 0) : current - 1);
		}
	}

	return (
		<div className="flex flex-col lg:grid lg:grid-cols-[26.57%_minmax(0,1fr)]">
			<div className="lg:border-tmo-background/10 contents lg:flex lg:min-w-0 lg:flex-col lg:border-r lg:bg-(--monitor) lg:px-6">
				{result}
				<div
					ref={monitor}
					className="order-1 flex scroll-mt-4 flex-col justify-center bg-(--monitor) px-4 lg:px-0"
				>
					<ReplayCube
						compact
						replay={replay}
						cursor={player.position.cursor}
						solverMoves={solverMoves}
						orientation={orientation}
					/>
					<MoveTicker player={player} active={active} timeline={timeline} />
				</div>
				{children}
			</div>
			<div className="contents lg:block lg:min-w-0 lg:px-6">
				<div className="order-2 px-4 lg:px-0">
					{timeline.duration > 0 && (
						<SpeedGraph
							timeline={timeline}
							steps={stages}
							active={active}
							elapsed={player.elapsed}
							onSeek={player.seek}
							onStep={move}
						/>
					)}
					<PlaybackControls
						player={player}
						replay={replay}
						previousStage={stages[stageIndex - 1]}
						nextStage={stages[stageIndex + 1]}
						onStep={move}
					/>
				</div>
				<div className="order-4 px-4 lg:px-0">
					<StepComparison
						{...comparison}
						steps={steps}
						active={active}
						onSeek={selectStep}
					/>
				</div>
				{scramble}
			</div>
		</div>
	);
}
