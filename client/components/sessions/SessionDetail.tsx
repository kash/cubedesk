import History from '@/components/modules/history/History';
import ScrambleVisual from '@/components/modules/scramble/ScrambleVisual';
import ScrambledCube from '@/components/play/game/ScrambledCube';
import SessionAnalytics from '@/components/sessions/SessionAnalytics';
import SessionSummary from '@/components/sessions/SessionSummary';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select';
import {getSessionEvents} from '@/db/sessions/query';
import {updateSessionDb} from '@/db/sessions/update';
import {setCurrentSession, setEventType} from '@/db/settings/update';
import {fetchLastSolve} from '@/db/solves/query';
import {Session} from '@/types/session';
import {getEventTypeInfoById, getEventTypeName, getScrambleTypeById} from '@/util/cubes/util';
import {useSettings} from '@/util/hooks/useSettings';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {toastError} from '@/util/toast';
import {ArrowDown, ArrowUp, Cube, PencilSimple, Timer} from 'phosphor-react';
import React, {useMemo, useState} from 'react';
import {useHistory} from 'react-router-dom';

function SessionName({session}: {session: Session}) {
	const [editing, setEditing] = useState(false);

	function save(value: string) {
		setEditing(false);
		const name = value.trim();
		if (name && name !== session.name) {
			updateSessionDb(session, {name}).catch(() => toastError('Could not rename session'));
		}
	}

	if (editing) {
		return (
			<Input
				autoFocus
				aria-label="Session name"
				defaultValue={session.name}
				maxLength={200}
				onFocus={(event) => event.currentTarget.select()}
				onBlur={(event) => save(event.currentTarget.value)}
				onKeyDown={(event) => {
					if (event.nativeEvent.isComposing) return;
					if (event.key === 'Enter') event.currentTarget.blur();
					if (event.key === 'Escape') {
						event.currentTarget.value = session.name;
						event.currentTarget.blur();
					}
				}}
			/>
		);
	}

	return (
		<h2 className="mb-0 text-2xl">
			<button
				type="button"
				className="text-text focus-visible:ring-primary/50 group flex max-w-full items-center gap-2 rounded-md p-0 text-left text-2xl font-medium tracking-tight focus-visible:ring-2"
				onClick={() => setEditing(true)}
				aria-label={`Rename ${session.name || 'Untitled session'}`}
				title="Rename session"
			>
				<span className="wrap-anywhere">{session.name || 'Untitled session'}</span>
				<PencilSimple className="text-text/45 group-hover:text-text size-4 shrink-0" />
			</button>
		</h2>
	);
}

export default React.memo(function SessionDetail({
	session,
	current,
}: {
	session: Session;
	current: boolean;
}) {
	const history = useHistory();
	const timerEvent = useSettings('event_type');
	useSolveDb();
	const events = getSessionEvents(session);
	const [selection, setSelection] = useState<string>();
	const event = events.find(({id}) => id === selection) || events[0];
	const eventId = event?.id || (current && timerEvent) || '333';
	const eventType = getEventTypeInfoById(eventId);
	const puzzle = getScrambleTypeById(eventType?.scramble || '');
	const [oldestFirst, setOldestFirst] = useState(false);
	const filterOptions = useMemo(
		() => ({session_id: session.id, event_type: eventId}),
		[session.id, eventId],
	);

	const single = event?.count === 1 ? fetchLastSolve(filterOptions) : null;

	function openTimer() {
		if (!current) setCurrentSession(session.id);
		if (timerEvent !== eventId) setEventType(eventId);
		history.push('/');
	}

	return (
		<div className="@container/detail min-w-0">
			<div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-4">
				<div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
					{puzzle?.size ? (
						<ScrambledCube
							className="size-12 shrink-0 @lg/detail:size-14"
							scramble=""
							size={puzzle.size}
						/>
					) : (
						<Cube weight="duotone" className="text-text/70 size-12 shrink-0" />
					)}
					<div className="min-w-0 flex-1">
						<SessionName session={session} />
						<div className="text-text/55 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
							{current && (
								<>
									<span className="sessions-accent flex items-center gap-1.5 font-medium">
										<span className="size-1.5 rounded-full bg-current" />
										Current
									</span>
									<span aria-hidden>·</span>
								</>
							)}
							{events.length <= 1 && (
								<>
									<span className="wrap-anywhere">
										{eventType?.name || eventId}
									</span>
									<span aria-hidden>·</span>
								</>
							)}
							<span>
								Created{' '}
								{new Date(session.created_at).toLocaleDateString(undefined, {
									month: 'short',
									day: 'numeric',
									year: 'numeric',
								})}
							</span>
						</div>
					</div>
				</div>
				<div className="flex w-full items-center gap-2 @[450px]/detail:w-auto">
					{events.length > 1 && (
						<Select value={eventId} onValueChange={setSelection}>
							<SelectTrigger
								className="max-w-44 min-w-0 flex-1 @[450px]/detail:flex-auto"
								aria-label="Event type"
							>
								<SelectValue>
									<span className="truncate">{eventType?.name || eventId}</span>
								</SelectValue>
							</SelectTrigger>
							<SelectContent align="end">
								{events.map(({id, count}) => (
									<SelectItem
										key={id}
										value={id}
										endContent={
											<span className="text-text/55 text-xs">
												{count.toLocaleString()}{' '}
												{count === 1 ? 'solve' : 'solves'}
											</span>
										}
									>
										{getEventTypeName(id) || id}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}
					<Button className="flex-1 @[450px]/detail:flex-none" onClick={openTimer}>
						<Timer weight="bold" />
						Open timer
					</Button>
				</div>
			</div>
			{event ? (
				<>
					<div className="sessions-overview">
						<SessionSummary filterOptions={filterOptions} count={event.count} />
						<SessionAnalytics filterOptions={filterOptions} />
					</div>
					<section className="mt-6" aria-label="Solve history">
						<div className="mb-3 flex items-center justify-between gap-2">
							<h3 className="mb-0 text-lg font-medium tracking-tight">
								Solve history
							</h3>
							{!single && (
								<Button
									variant="ghost"
									size="sm"
									className="text-text/65 hover:text-text"
									onClick={() => setOldestFirst(!oldestFirst)}
								>
									{oldestFirst ? <ArrowUp /> : <ArrowDown />}
									{oldestFirst ? 'Oldest first' : 'Newest first'}
								</Button>
							)}
						</div>
						<div className="sessions-history">
							<History
								key={`${eventId}-${oldestFirst}`}
								filterOptions={filterOptions}
								reverseOrder={oldestFirst}
								showDetails
								listClassName="max-h-[420px]"
							/>
						</div>
						{single?.scramble && (
							<div className="flex flex-col items-center gap-6 py-6 @md/detail:flex-row">
								{puzzle && puzzle.id !== 'none' && (
									<div className="w-48 shrink-0">
										<ScrambleVisual
											eventType={eventId}
											scramble={single.scramble}
											compact
										/>
									</div>
								)}
								<div className="min-w-0">
									<h4 className="text-text/60 mb-2 text-xs font-medium">
										Scramble
									</h4>
									<p className="font-mono text-sm leading-6 wrap-anywhere">
										{single.scramble}
									</p>
								</div>
							</div>
						)}
					</section>
				</>
			) : (
				<div className="sessions-overview flex flex-col items-center gap-2 px-6 py-16 text-center">
					<Timer className="text-text/40 mb-2 size-9" />
					<h3 className="mb-0 text-lg font-medium">No solves yet</h3>
					<p className="text-text/60 text-sm">
						Open the timer to record your first solve in this session.
					</p>
				</div>
			)}
		</div>
	);
});
