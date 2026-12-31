import CopyText from '@/components/common/CopyText';
import {setTimerParams} from '@/components/timer/helpers/params';
import {Button} from '@/components/ui/button';
import {AutosizeTextarea} from '@/components/ui/textarea';
import {fetchSessionById} from '@/db/sessions/query';
import {getSetting} from '@/db/settings/query';
import {setEventType} from '@/db/settings/update';
import {fetchSolves} from '@/db/solves/query';
import {Solve, SolveAnalysis, SolveSummary} from '@/types/solve';
import {api} from '@/util/api';
import {cn} from '@/util/cn';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {useOnline} from '@/util/hooks/useOnline';
import {useSettings} from '@/util/hooks/useSettings';
import {useTheme} from '@/util/hooks/useTheme';
import {getTimerStore} from '@/util/store/getTimer';
import {getTimeString} from '@/util/time';
import {toastError} from '@/util/toast';
import {
	ArrowCounterClockwise,
	Bluetooth,
	CaretLeft,
	CaretRight,
	Check,
	Cube,
	Note,
	PencilSimple,
	Trash,
	UploadSimple,
} from 'phosphor-react';
import React, {useCallback, useMemo, useRef, useState} from 'react';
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
	onSelect?: (solve: Solve) => void;
	onClose?: () => void;
	onShare?: () => void;
	sharing: boolean;
	actions?: {
		togglePlusTwo: () => void;
		toggleDnf: () => void;
		deleteSolve: () => void;
		toggleEditMode: () => void;
		editMode: boolean;
		handleChange: React.ChangeEventHandler<HTMLTextAreaElement>;
	};
}

function Header({solve, actions, onShare, sharing, onSelect}: Props) {
	const {event_type, id} = solve;
	const session_id = onSelect && solve.session_id;
	const session = session_id && fetchSessionById(session_id);
	const solves = useMemo(
		() => (session_id ? fetchSolves({session_id, event_type}) : []),
		[session_id, event_type],
	);
	const index = solves.findIndex((s) => s.id === id);
	const previous = index >= 0 ? solves.find((s, i) => i > index && s.is_smart_cube) : undefined;
	const next = index >= 0 ? solves.findLast((s, i) => i < index && s.is_smart_cube) : undefined;
	return (
		<header className="border-tmo-background/10 flex min-h-[62px] flex-wrap items-center gap-x-3 gap-y-2 border-b py-3 pr-14 pl-4">
			<div className="flex items-center gap-1">
				{index >= 0 && (
					<Button
						size="icon-xs"
						variant="ghost"
						aria-label="Previous smart solve"
						disabled={!previous}
						onClick={() => previous && onSelect?.(previous)}
					>
						<CaretLeft />
					</Button>
				)}
				<h2 className="text-[17px] font-semibold">
					Solve{index >= 0 ? ' #' + (solves.length - index) : ''}
				</h2>
				{index >= 0 && (
					<Button
						size="icon-xs"
						variant="ghost"
						aria-label="Next smart solve"
						disabled={!next}
						onClick={() => next && onSelect?.(next)}
					>
						<CaretRight />
					</Button>
				)}
			</div>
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
							className="bg-tmo-background/8 aria-pressed:text-warning"
						>
							+2
						</Button>
						<Button
							variant="ghost"
							size="sm"
							aria-pressed={solve.dnf}
							onClick={actions.toggleDnf}
							className="bg-tmo-background/8 aria-pressed:text-error"
						>
							DNF
						</Button>
						<Button
							variant="ghost"
							size={actions.editMode ? 'sm' : 'icon-sm'}
							aria-label={actions.editMode ? 'Save' : 'Edit solve'}
							onClick={actions.toggleEditMode}
						>
							{actions.editMode ? (
								<>
									<Check />
									Save
								</>
							) : (
								<PencilSimple />
							)}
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
				{onShare && (
					<>
						<span className="border-tmo-background/20 mx-1 h-4 border-l" />
						<Button variant="ghost" size="sm" disabled={sharing} onClick={onShare}>
							<UploadSimple />
							Share
						</Button>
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
		<div className="border-tmo-background/10 order-3 flex flex-col justify-center gap-4 border-t px-5 py-4 lg:min-h-[200px] lg:px-0">
			<dl className="grid grid-cols-3 gap-y-4">
				{metrics.map(([key, value]) => (
					<div key={key}>
						<dt className="text-[13px] opacity-70">{key}</dt>
						<dd className="font-mono text-[18px] font-medium">{value}</dd>
					</div>
				))}
			</dl>
			<div className="flex items-center gap-2 text-sm">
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
		<div className="order-5 flex min-h-[70px] items-center px-4 py-3 lg:px-0">
			<div className="bg-tmo-background/7 flex w-full flex-wrap items-center gap-2 rounded-lg px-3 py-2.5 text-[13px]">
				<span className="font-medium opacity-70">Scramble</span>
				{actions?.editMode ? (
					<AutosizeTextarea
						name="scramble"
						aria-label="Scramble"
						value={solve.scramble}
						onChange={actions.handleChange}
					/>
				) : (
					<span className="max-w-full min-w-32 flex-[0_1_auto] font-mono wrap-anywhere">
						{solve.scramble || '—'}
					</span>
				)}
				{solve.scramble && (
					<>
						<CopyText
							text={solve.scramble}
							buttonProps={{
								variant: 'ghost',
								size: 'icon-xs',
								title: 'Copy scramble',
								'aria-label': 'Copy scramble',
							}}
						/>
						{actions && !actions.editMode && (
							<Button variant="ghost" size="xs" className="ml-auto" onClick={retry}>
								<ArrowCounterClockwise />
								Retry
							</Button>
						)}
					</>
				)}
			</div>
		</div>
	);
}

export default function SmartSolve(props: Props) {
	const {solve, replay, actions} = props;
	const [limit, setLimit] = useState(50);

	const online = useOnline();
	const theme = useTheme('background_color');
	const timerFont = useSettings('timer_font_family');
	const compare = !!props.onSelect && !!solve.session_id && !solve.demo_mode && online;
	const averages = api.solve.smartAverages.useQuery(
		{id: solve.id, limit},
		{enabled: compare, refetchOnWindowFocus: false, retry: false},
	);
	const steps = useMemo(() => getSteps(solve), [solve]);
	const timeline = useMemo(() => getTimeline(replay), [replay]);
	const avg = averages.data;
	const change =
		avg?.time != null && !solve.dnf ? Number((solve.time - avg.time).toFixed(2)) : null;
	const reference =
		avg?.count === 1 ? 'your previous solve' : 'your ' + avg?.count + '-solve average';
	const time = getTimeString(solve.time);

	return (
		<div
			data-smart-solve
			className={cn(
				'font-roboto text-text overflow-hidden rounded-[17px] bg-(--panel) antialiased [--font-mono:"Roboto_Mono",monospace]',
				{
					'[--gain:#78daad] [--monitor:#0b0c0e] [--panel:#111112] [--pause:#ffbe73] [--recognition:#cfc0eb] [--speed:#86bbff]':
						theme.isDark,
					'[--gain:#087847] [--monitor:#f4f5f8] [--panel:#ffffff] [--pause:#a45400] [--recognition:#705197] [--speed:#2567b8]':
						!theme.isDark,
				},
			)}
		>
			<Header {...props} />
			<ReplayAnalysis
				replay={replay}
				timeline={timeline}
				steps={steps}
				comparison={{
					limit,
					setLimit,
					averages: avg?.steps,
					compare,
					face: solve.smart_stats?.cross_face,
					solution: timeline.moves.join(' '),
				}}
				result={
					<div className="flex min-h-24 flex-col items-center justify-center bg-(--monitor) px-3 py-3 lg:min-h-[121px] lg:px-0">
						<div
							style={{fontFamily: timerFont + ', monospace'}}
							className={cn('font-medium tracking-[-.045em]', {
								'text-[60px]/[72px] font-semibold': time.length <= 7,
								'text-4xl': time.length > 7,
							})}
						>
							{time}
						</div>
						{change != null && avg && (
							<div className="text-text/70 text-center text-sm">
								<span
									className={cn('font-medium', {
										'text-(--gain)': change < 0,
										'text-(--pause)': change > 0,
									})}
								>
									{change === 0
										? 'Matched'
										: Math.abs(change).toFixed(2) +
											's ' +
											(change > 0 ? 'slower than' : 'faster than')}
								</span>{' '}
								{reference}
							</div>
						)}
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
				<section className="border-tmo-background/10 order-6 min-h-[109px] border-t px-5 py-4 lg:px-0">
					<h3 className="mb-2 flex items-center gap-2 text-sm font-medium">
						<Note size={16} />
						Notes
						{actions && (
							<Button
								variant="ghost"
								size="icon-xs"
								className="ml-auto"
								aria-label={actions.editMode ? 'Save notes' : 'Edit notes'}
								onClick={actions.toggleEditMode}
							>
								{actions.editMode ? <Check /> : <PencilSimple />}
							</Button>
						)}
					</h3>
					{actions?.editMode ? (
						<AutosizeTextarea
							name="notes"
							aria-label="Notes"
							value={solve.notes ?? ''}
							onChange={actions.handleChange}
						/>
					) : (
						<p className="text-sm wrap-anywhere whitespace-pre-wrap opacity-70">
							{solve.notes || 'No notes for this solve'}
						</p>
					)}
				</section>
			</ReplayAnalysis>
		</div>
	);
}

interface AnalysisProps {
	replay: Replay;
	timeline: Timeline;
	steps: ReturnType<typeof getSteps>;
	comparison: Omit<React.ComponentProps<typeof StepComparison>, 'active' | 'steps' | 'onSeek'>;
	result: React.ReactNode;
	scramble: React.ReactNode;
	children: React.ReactNode;
}

function ReplayAnalysis({
	replay,
	timeline,
	steps,
	comparison,
	result,
	scramble,
	children,
}: AnalysisProps) {
	const player = usePlayback(replay);
	const [expanded, setExpanded] = useState(false);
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
	const active =
		steps.find((s) => s.end > player.elapsed && s.end > s.start) ??
		steps.findLast((s) => s.end > s.start);
	function move(direction: number) {
		if (direction === 1 && !player.finished) player.step(player.next);
		if (direction === -1 && player.current) player.step(player.current - 1);
	}

	return (
		<div
			className={cn('flex flex-col lg:grid lg:grid-cols-[26.57%_minmax(0,1fr)]', {
				'lg:grid-cols-[40%_minmax(0,1fr)]': expanded,
			})}
		>
			<div className="lg:border-tmo-background/10 contents lg:flex lg:min-w-0 lg:flex-col lg:border-r lg:bg-(--monitor) lg:px-6">
				{result}
				<div
					ref={monitor}
					className="order-1 flex scroll-mt-4 flex-col justify-center bg-(--monitor) px-4 lg:px-0"
				>
					<ReplayCube
						compact
						expanded={expanded}
						replay={replay}
						cursor={player.position.cursor}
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
							steps={steps}
							active={active}
							elapsed={player.elapsed}
							onSeek={player.seek}
							onStep={move}
						/>
					)}
					<PlaybackControls
						player={player}
						replay={replay}
						active={active}
						expanded={expanded}
						setExpanded={setExpanded}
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
