import './sessions.css';
import CreateNewSession from '@/components/sessions/CreateNewSession';
import Session from '@/components/sessions/Session';
import SessionDetail from '@/components/sessions/SessionDetail';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent} from '@/components/ui/dialog';
import {InputGroup, InputGroupAddon, InputGroupInput} from '@/components/ui/input-group';
import {fetchSessionById, fetchSessions} from '@/db/sessions/query';
import {reorderSessions} from '@/db/sessions/update';
import {fetchSolveCount} from '@/db/solves/query';
import {cn} from '@/util/cn';
import {useSessionDb} from '@/util/hooks/useSessionDb';
import {useSettings} from '@/util/hooks/useSettings';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {
	closestCenter,
	DndContext,
	DragEndEvent,
	KeyboardSensor,
	PointerSensor,
	useSensor,
	useSensors,
} from '@dnd-kit/core';
import {restrictToVerticalAxis} from '@dnd-kit/modifiers';
import {
	arrayMove,
	SortableContext,
	sortableKeyboardCoordinates,
	verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {CaretDown, MagnifyingGlass, Plus} from 'phosphor-react';
import React, {useState} from 'react';

export default function Sessions() {
	useSessionDb();
	useSolveDb();
	const currentId = useSettings('session_id');
	const [selectedId, setSelectedId] = useState(currentId);
	const [creating, setCreating] = useState(false);
	const [expanded, setExpanded] = useState(false);
	const [search, setSearch] = useState('');
	const sessions = fetchSessions();
	const selected = fetchSessionById(selectedId) || sessions[0];
	const query = search.trim().toLowerCase();
	const filtered = sessions.filter((session) => session.name.toLowerCase().includes(query));

	const sensors = useSensors(
		useSensor(KeyboardSensor, {coordinateGetter: sortableKeyboardCoordinates}),
		useSensor(PointerSensor, {activationConstraint: {distance: 6}}),
	);

	function selectSession(id: string) {
		setSelectedId(id);
		setExpanded(false);
	}

	function onDragEnd({active, over}: DragEndEvent) {
		if (!over || active.id === over.id) return;
		const ids = sessions.map((session) => session.id);
		const from = ids.indexOf(String(active.id));
		const to = ids.indexOf(String(over.id));
		if (from !== -1 && to !== -1) reorderSessions(arrayMove(ids, from, to));
	}

	return (
		<div className="sessions-page @container/sessions w-full">
			<div className="sessions-layout">
				<aside className="sessions-sidebar" aria-label="Your sessions">
					<div className="flex items-center justify-between gap-2">
						<h1 className="text-3xl font-medium tracking-tight">
							<span className="hidden font-sans @[800px]/sessions:inline">
								Sessions
							</span>
							<button
								type="button"
								className="text-text flex items-center gap-2 p-0 font-sans text-2xl font-medium tracking-tight focus-visible:ring-2 @[320px]/sessions:text-3xl @[800px]/sessions:hidden"
								onClick={() => setExpanded(!expanded)}
								aria-expanded={expanded}
								aria-controls="session-list"
							>
								Sessions
								<CaretDown className={cn('size-5', {'rotate-180': expanded})} />
							</button>
						</h1>
						<Button variant="outline" size="sm" onClick={() => setCreating(true)}>
							<Plus weight="bold" />
							New session
						</Button>
					</div>
					<div
						id="session-list"
						className={cn('mt-5 @[800px]/sessions:block', {hidden: !expanded})}
					>
						<InputGroup>
							<InputGroupAddon>
								<MagnifyingGlass weight="bold" />
							</InputGroupAddon>
							<InputGroupInput
								type="search"
								placeholder={
									sessions.length > 1
										? `Search ${sessions.length.toLocaleString()} sessions`
										: 'Search sessions'
								}
								aria-label="Search sessions"
								value={search}
								onChange={(event) => setSearch(event.target.value)}
							/>
						</InputGroup>
						<DndContext
							sensors={sensors}
							collisionDetection={closestCenter}
							modifiers={[restrictToVerticalAxis]}
							onDragEnd={onDragEnd}
						>
							<SortableContext
								items={filtered}
								strategy={verticalListSortingStrategy}
							>
								<div className="sessions-list">
									{filtered.map((session) => (
										<Session
											key={session.id}
											session={session}
											count={fetchSolveCount({session_id: session.id})}
											currentId={currentId}
											selected={selected?.id === session.id}
											onSelect={selectSession}
											sortable={!query && sessions.length > 1}
										/>
									))}
									{query && !filtered.length && (
										<p
											role="status"
											className="text-text/60 py-8 text-center text-sm"
										>
											No matching sessions
										</p>
									)}
								</div>
							</SortableContext>
						</DndContext>
					</div>
				</aside>
				{selected ? (
					<SessionDetail
						key={selected.id}
						session={selected}
						current={selected.id === currentId}
					/>
				) : (
					<div className="flex flex-col items-center justify-center gap-4 py-20">
						<p>Create a session to start organizing your solves.</p>
						<Button onClick={() => setCreating(true)}>Create a session</Button>
					</div>
				)}
			</div>
			<Dialog open={creating} onOpenChange={setCreating}>
				<DialogContent>
					<CreateNewSession
						onComplete={(session) => {
							setCreating(false);
							setSearch('');
							selectSession(session.id);
						}}
					/>
				</DialogContent>
			</Dialog>
		</div>
	);
}
