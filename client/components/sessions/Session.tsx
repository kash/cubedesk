import ConfirmDialog from '@/components/common/ConfirmDialog';
import ActionMenu from '@/components/common/inputs/ActionMenu';
import {Button} from '@/components/ui/button';
import {Dialog, DialogClose, DialogContent, DialogHeader} from '@/components/ui/dialog';
import {Input} from '@/components/ui/input';
import {fetchSessionById} from '@/db/sessions/query';
import {deleteSessionDb, mergeSessionsDb, updateSessionDb} from '@/db/sessions/update';
import {setCurrentSession, setEventType} from '@/db/settings/update';
import {fetchLastSolve, fetchSolveCount} from '@/db/solves/query';
import {Session as SessionSchema} from '@/types/session';
import {cn} from '@/util/cn';
import {getDateFromNow} from '@/util/dates';
import {toastError, toastSuccess} from '@/util/toast';
import {useSortable} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {
	ChartBar,
	CheckCircle,
	DotsSixVertical,
	DotsThree,
	GitMerge,
	PencilSimple,
	Trash,
} from 'phosphor-react';
import React, {useState} from 'react';

interface Props {
	session: SessionSchema;
	currentId: string;
	sortable: boolean;
}

export default function Session({session, currentId, sortable}: Props) {
	const [action, setAction] = useState<'rename' | 'merge' | 'delete' | null>(null);
	const {
		attributes,
		listeners,
		setActivatorNodeRef,
		setNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({id: session.id, disabled: !sortable});
	const current = fetchSessionById(currentId);
	const isCurrent = currentId === session.id;
	const name = session.name || 'Untitled session';
	const lastSolve = fetchLastSolve({session_id: session.id});
	const count = fetchSolveCount({session_id: session.id});
	const merging = action === 'merge';

	function makeCurrent() {
		setCurrentSession(session.id);
		setEventType(lastSolve?.event_type || '333');
	}

	async function confirmAction() {
		if (isCurrent) return;
		try {
			if (merging) {
				if (!current) return;
				await mergeSessionsDb(session.id, currentId);
				toastSuccess(`Merged "${name}" into "${current.name}"`);
			} else {
				await deleteSessionDb(session);
				toastSuccess(`Deleted session "${name}"`);
			}
		} catch {
			toastError(merging ? 'Could not merge sessions' : 'Could not delete session');
		}
	}

	return (
		<div
			ref={setNodeRef}
			style={{transform: CSS.Transform.toString(transform), transition}}
			className={cn('relative flex items-center gap-2 rounded-lg px-1.5 py-2', {
				'bg-tmo-module/[0.07]': isCurrent,
				'hover:bg-tmo-module/5': !isCurrent,
				'bg-module z-10 shadow-lg': isDragging,
				'pl-3': !sortable,
			})}
		>
			{sortable && (
				<Button
					variant="ghost"
					ref={setActivatorNodeRef}
					className="text-text/50 hover:text-text w-6 cursor-grab touch-none p-0 active:cursor-grabbing"
					{...attributes}
					{...listeners}
					aria-label={`Reorder ${name}`}
				>
					<DotsSixVertical weight="bold" />
				</Button>
			)}
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-2">
					<span className="truncate text-sm font-medium" title={name}>
						{name}
					</span>
					{isCurrent && (
						<span className="text-text/65 flex items-center gap-1.5 text-xs">
							<span className="size-1.5 rounded-full bg-emerald-500" />
							Current
						</span>
					)}
				</div>
				<div className="text-text/60 mt-0.5 truncate text-xs">
					{count
						? `${count.toLocaleString()} ${count === 1 ? 'solve' : 'solves'}`
						: 'No solves'}
					{' · '}
					{lastSolve?.started_at
						? getDateFromNow(lastSolve.started_at)
						: `Created ${getDateFromNow(session.created_at)}`}
				</div>
			</div>
			<ActionMenu
				icon={<DotsThree className="size-5" weight="bold" />}
				triggerProps={{
					variant: 'ghost',
					size: 'icon-sm',
					className: 'text-text/60 hover:text-text',
					'aria-label': `Actions for ${name}`,
				}}
				options={[
					{text: 'Rename', icon: <PencilSimple />, onClick: () => setAction('rename')},
					{
						text: 'Make current',
						icon: <CheckCircle />,
						onClick: makeCurrent,
						hidden: isCurrent,
					},
					{
						text: 'View stats',
						icon: <ChartBar />,
						link: `/stats?sessionId=${encodeURIComponent(session.id)}`,
					},
					{
						text: 'Merge session',
						icon: <GitMerge />,
						onClick: () => setAction('merge'),
						hidden: isCurrent,
						disabled: !current,
					},
					{
						text: 'Delete session',
						icon: <Trash />,
						onClick: () => setAction('delete'),
						hidden: isCurrent,
					},
				]}
			/>
			{action === 'rename' && (
				<Dialog open onOpenChange={() => setAction(null)}>
					<DialogContent width={400}>
						<DialogHeader title="Rename session" />
						<RenameSession session={session} onClose={() => setAction(null)} />
					</DialogContent>
				</Dialog>
			)}
			{(merging || action === 'delete') && (
				<ConfirmDialog
					open
					onOpenChange={(open) => {
						if (!open) setAction(null);
					}}
					title={merging ? 'Merge sessions' : 'Delete session'}
					buttonText={merging ? 'Merge sessions' : 'Delete session'}
					description={
						merging
							? `Move all solves from "${name}" into "${current?.name}" and delete "${name}"? This can’t be undone.`
							: `Delete "${name}" and all its solves? This can’t be undone.`
					}
					triggerAction={confirmAction}
				/>
			)}
		</div>
	);
}

function RenameSession({session, onClose}: {session: SessionSchema; onClose: () => void}) {
	const [name, setName] = useState(session.name);

	function save(event: React.FormEvent) {
		event.preventDefault();
		const trimmed = name.trim();
		if (!trimmed || trimmed === session.name) return;
		updateSessionDb(session, {name: trimmed}).catch(() =>
			toastError('Could not rename session'),
		);
		onClose();
	}

	return (
		<form onSubmit={save}>
			<Input
				aria-label="Session name"
				value={name}
				onChange={(event) => setName(event.target.value)}
				onFocus={(event) => event.currentTarget.select()}
				maxLength={200}
			/>
			<div className="mt-5 flex justify-end gap-2">
				<DialogClose asChild>
					<Button variant="outline">Cancel</Button>
				</DialogClose>
				<Button type="submit" disabled={!name.trim() || name.trim() === session.name}>
					Save
				</Button>
			</div>
		</form>
	);
}
