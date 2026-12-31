import CreateNewSession from '@/components/sessions/CreateNewSession';
import Session from '@/components/sessions/Session';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent} from '@/components/ui/dialog';
import {InputGroup, InputGroupAddon, InputGroupInput} from '@/components/ui/input-group';
import {fetchSessions} from '@/db/sessions/query';
import {reorderSessions} from '@/db/sessions/update';
import {useSessionDb} from '@/util/hooks/useSessionDb';
import {useSettings} from '@/util/hooks/useSettings';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {toastError} from '@/util/toast';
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
import {MagnifyingGlass, Plus} from 'phosphor-react';
import React, {useState} from 'react';

export default function ManageSessions() {
	useSessionDb();
	useSolveDb();
	const currentId = useSettings('session_id');
	const [creating, setCreating] = useState(false);
	const [search, setSearch] = useState('');
	const sessions = fetchSessions();
	const query = search.trim().toLowerCase();
	const filtered = sessions.filter((session) => session.name.toLowerCase().includes(query));

	const sensors = useSensors(
		useSensor(KeyboardSensor, {coordinateGetter: sortableKeyboardCoordinates}),
		useSensor(PointerSensor, {activationConstraint: {distance: 6}}),
	);

	function onDragEnd({active, over}: DragEndEvent) {
		if (!over || active.id === over.id || query) return;
		const ids = sessions.map((session) => session.id);
		const from = ids.indexOf(String(active.id));
		const to = ids.indexOf(String(over.id));
		if (from === -1 || to === -1) return;
		reorderSessions(arrayMove(ids, from, to)).catch(() =>
			toastError('Could not reorder sessions'),
		);
	}

	return (
		<>
			<div className="mb-3 flex items-center gap-2">
				<InputGroup className="min-w-0">
					<InputGroupAddon>
						<MagnifyingGlass />
					</InputGroupAddon>
					<InputGroupInput
						type="search"
						placeholder="Search sessions"
						aria-label="Search sessions"
						value={search}
						onChange={(event) => setSearch(event.target.value)}
					/>
				</InputGroup>
				<Button variant="outline" onClick={() => setCreating(true)}>
					<Plus weight="bold" />
					New session
				</Button>
			</div>
			<DndContext
				sensors={sensors}
				collisionDetection={closestCenter}
				modifiers={[restrictToVerticalAxis]}
				onDragEnd={onDragEnd}
			>
				<SortableContext items={filtered} strategy={verticalListSortingStrategy}>
					<div className="-mx-1 space-y-1 overflow-y-auto overscroll-contain">
						{filtered.map((session) => (
							<Session
								key={session.id}
								session={session}
								currentId={currentId}
								sortable={!query && sessions.length > 1}
							/>
						))}
						{!filtered.length && (
							<p role="status" className="text-text/60 py-8 text-center text-sm">
								{query ? 'No matching sessions' : 'No sessions yet'}
							</p>
						)}
					</div>
				</SortableContext>
			</DndContext>
			<Dialog open={creating} onOpenChange={setCreating}>
				<DialogContent>
					<CreateNewSession
						onComplete={() => {
							setCreating(false);
							setSearch('');
						}}
					/>
				</DialogContent>
			</Dialog>
		</>
	);
}
