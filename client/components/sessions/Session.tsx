import ConfirmDialog from '@/components/common/ConfirmDialog';
import ActionMenu from '@/components/common/inputs/ActionMenu';
import {Button} from '@/components/ui/button';
import {fetchSessionById} from '@/db/sessions/query';
import {deleteSessionDb, mergeSessionsDb} from '@/db/sessions/update';
import {setCurrentSession, setEventType} from '@/db/settings/update';
import {fetchLastSolve} from '@/db/solves/query';
import {Session as SessionSchema} from '@/types/session';
import {cn} from '@/util/cn';
import {getDateFromNow} from '@/util/dates';
import {toastSuccess} from '@/util/toast';
import {useSortable} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {CheckCircle, DotsSixVertical, DotsThree, GitMerge, Trash} from 'phosphor-react';
import React, {useState} from 'react';

interface Props {
	session: SessionSchema;
	count: number;
	currentId: string;
	selected: boolean;
	onSelect: (id: string) => void;
	sortable: boolean;
}

export default function Session({session, count, currentId, selected, onSelect, sortable}: Props) {
	const [action, setAction] = useState<'merge' | 'delete' | null>(null);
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
	const merging = action === 'merge';

	function makeCurrent() {
		setCurrentSession(session.id);
		setEventType(lastSolve?.event_type || '333');
	}

	async function confirmAction() {
		if (isCurrent) return;
		if (merging) {
			if (!current) return;
			await mergeSessionsDb(session.id, currentId);
		} else {
			await deleteSessionDb(session);
			toastSuccess(`Deleted session "${name}"`);
		}
		onSelect(currentId);
	}

	return (
		<div
			ref={setNodeRef}
			style={{transform: CSS.Transform.toString(transform), transition}}
			className={cn(
				'group/session relative flex items-center gap-1 rounded-xl px-1.5 transition-colors',
				{
					'bg-tmo-module/[0.09]': selected,
					'hover:bg-tmo-module/5': !selected,
					'bg-module z-10 shadow-lg': isDragging,
					'pl-3': !sortable,
				},
			)}
		>
			{sortable && (
				<Button
					variant="ghost"
					ref={setActivatorNodeRef}
					className={cn(
						'text-text/50 hover:text-text mr-1.5 h-11 w-5 cursor-grab touch-none self-start p-0 transition group-hover/session:opacity-100 hover:bg-transparent focus-visible:opacity-100 active:cursor-grabbing',
						{'[@media(hover:hover)]:opacity-0': !isDragging},
					)}
					{...attributes}
					{...listeners}
					aria-label={`Reorder ${name}`}
				>
					<DotsSixVertical weight="bold" />
				</Button>
			)}
			<button
				type="button"
				className="text-text focus-visible:ring-primary/50 min-w-0 flex-1 rounded-md py-3 text-left focus-visible:ring-2"
				aria-pressed={selected}
				onClick={() => onSelect(session.id)}
				title={name}
			>
				<span className="block truncate text-[14px] leading-5 font-medium">{name}</span>
				<span className="text-text/60 mt-1 block truncate text-[12px]">
					{count
						? `${count.toLocaleString()} ${count === 1 ? 'solve' : 'solves'}`
						: 'No solves'}
					{' · '}
					{lastSolve?.started_at
						? getDateFromNow(lastSolve.started_at)
						: `Created ${getDateFromNow(session.created_at)}`}
				</span>
			</button>
			{isCurrent ? (
				<span
					className="flex size-8 shrink-0 items-center justify-center"
					title="Current session"
				>
					<span className="size-2 rounded-full bg-emerald-500" />
					<span className="sr-only">Current session</span>
				</span>
			) : (
				<ActionMenu
					icon={<DotsThree className="size-5" weight="bold" />}
					triggerProps={{
						variant: 'ghost',
						size: 'icon-sm',
						className: 'text-text/50 hover:text-text',
						'aria-label': `Actions for ${name}`,
					}}
					options={[
						{text: 'Make current', icon: <CheckCircle />, onClick: makeCurrent},
						{
							text: 'Merge session',
							icon: <GitMerge />,
							onClick: () => setAction('merge'),
							disabled: !current,
						},
						{
							text: 'Delete session',
							icon: <Trash />,
							onClick: () => setAction('delete'),
						},
					]}
				/>
			)}
			{action && (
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
