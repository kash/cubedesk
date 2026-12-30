import Checkbox from '@/components/common/Checkbox';
import EventPicker from '@/components/common/EventPicker';
import {
	ImportableData,
	ImportDataContext,
	ImportResult,
} from '@/components/settings/data/import-data/ImportData';
import SolveSummary, {countLabel} from '@/components/settings/data/import-data/SolveSummary';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Spinner} from '@/components/ui/spinner';
import {clearLocalData} from '@/db/persist/sync';
import {useSolveSyncState} from '@/db/persist/sync-status';
import {getSolveDb} from '@/db/solves/init';
import {generateUUID} from '@/shared/code';
import {importStartTimes, newImportSolves} from '@/shared/import';
import {MAX_IMPORT_SESSIONS, MAX_IMPORT_SOLVES} from '@/shared/request_limits';
import {SolveInput} from '@/types/solve';
import {toastError} from '@/util/toast';
import {trpc} from '@/util/trpc';
import {TRPCClientError} from '@trpc/client';
import {Warning, X} from 'phosphor-react';
import React, {useContext, useMemo, useRef, useState} from 'react';

function bySession(solves: SolveInput[]) {
	const grouped = new Map<string, SolveInput[]>();
	for (const solve of solves) {
		if (!solve.session_id) continue;
		const rows = grouped.get(solve.session_id) ?? [];
		rows.push(solve);
		grouped.set(solve.session_id, rows);
	}
	return grouped;
}

export default function ReviewImport({
	data,
	onImported,
}: {
	data: ImportableData;
	onImported?: (result: ImportResult) => void;
}) {
	const context = useContext(ImportDataContext);
	const submitted = useRef<Parameters<typeof trpc.imports.run.mutate>[0] | null>(null);
	const running = useRef(false);
	const [importEmptySessions, setImportEmptySessions] = useState(false);
	const [skipDuplicates, setSkipDuplicates] = useState(true);
	const syncing = useSolveSyncState() !== 'idle';
	const original = useMemo(() => bySession(data.solves), [data.solves]);
	const solves = useMemo(() => {
		if (!skipDuplicates || syncing) return data.solves;
		const starts = importStartTimes(data.solves);
		const existing = getSolveDb()
			.all()
			.filter(
				(solve) => solve.from_timer && solve.started_at && starts.has(solve.started_at),
			);
		return newImportSolves(data.solves, existing);
	}, [data.solves, skipDuplicates, syncing]);
	const grouped = useMemo(() => bySession(solves), [solves]);
	const hasEmptySessions = data.sessions.some(({id}) => !id || !original.has(id));
	const visible = data.sessions.filter(({id}) => importEmptySessions || (id && original.has(id)));
	const sessionsToImport = visible.filter(({id}) => !id || !original.has(id) || grouped.has(id));
	const skipped = data.solves.length - solves.length;
	const undated = useMemo(
		() => data.solves.filter((solve) => !solve.started_at || solve.started_at < 0).length,
		[data.solves],
	);
	const needsReview =
		data.sessionIdEventTypeMap &&
		visible.some(({id}) => id && original.has(id) && !data.sessionIdEventTypeMap?.[id]);

	async function importData() {
		if (running.current) return;
		if (
			!submitted.current &&
			(solves.length > MAX_IMPORT_SOLVES || sessionsToImport.length > MAX_IMPORT_SESSIONS)
		) {
			toastError(
				`Import up to ${MAX_IMPORT_SOLVES.toLocaleString()} solves and ${MAX_IMPORT_SESSIONS.toLocaleString()} sessions at a time. Try fewer sessions or a smaller file.`,
			);
			return;
		}
		running.current = true;
		context.setImporting(true);
		context.setImportLocked(true);
		try {
			if (!submitted.current) {
				// Freeze the payload for retries, even if the review controls later change.
				submitted.current = JSON.parse(
					JSON.stringify({
						attemptId: generateUUID(),
						skipDuplicates,
						source: context.importType,
						sessions: sessionsToImport,
						solves,
					}),
				);
			}
			const result = await trpc.imports.run.mutate(submitted.current!);
			if (result.status === 'failed') {
				submitted.current = null;
				context.setImportLocked(false);
				throw new Error(
					'Import failed. No data was saved. Please review your file and try again.',
				);
			}
			if (result.status === 'pending') {
				throw new Error(
					'This import has not reported a result yet. Check its status again shortly.',
				);
			}
			if (onImported) {
				onImported(result);
				return;
			}
			await clearLocalData();
			window.location.href = '/sessions';
		} catch (e) {
			if (
				e instanceof TRPCClientError &&
				(e.data?.code === 'BAD_REQUEST' ||
					e.data?.code === 'PAYLOAD_TOO_LARGE' ||
					(!context.importLocked && e.data?.code === 'TOO_MANY_REQUESTS'))
			) {
				// Validation rejected the request before an attempt was accepted.
				submitted.current = null;
				context.setImportLocked(false);
			}
			console.error(e);
			context.setImporting(false);
			toastError((e as Error).message);
		} finally {
			running.current = false;
		}
	}

	function updateSessionName(id: string, name: string) {
		context.setImportableData({
			...data,
			sessions: data.sessions.map((session) =>
				session.id === id ? {...session, name} : session,
			),
		});
	}

	function removeSession(id: string) {
		context.setImportableData({
			...data,
			sessions: data.sessions.filter((session) => session.id !== id),
			solves: data.solves.filter((solve) => solve.session_id !== id),
		});
	}

	function updateSessionEventType(id: string, event: string) {
		context.setImportableData({
			...data,
			sessionIdEventTypeMap: {...data.sessionIdEventTypeMap, [id]: event},
			solves: data.solves.map((solve) =>
				solve.session_id === id ? {...solve, event_type: event} : solve,
			),
		});
	}

	return (
		<div className="space-y-4">
			<div inert={context.importLocked}>
				<div className="flex items-center justify-between gap-2">
					<span className="text-text/70 truncate text-sm">{context.file.name}</span>
					<Button
						variant="secondary"
						size="sm"
						onClick={() => context.setImportableData(null)}
					>
						Change file
					</Button>
				</div>
				<Checkbox
					text="Skip duplicate solves"
					checked={skipDuplicates}
					onCheckedChange={setSkipDuplicates}
				/>
				{skipped > 0 && (
					<p className="text-text/65 mb-2 ml-6 text-xs">
						Matches use the event, start time, raw time and scramble. Saved notes and
						penalties stay unchanged.
					</p>
				)}
				{skipDuplicates && undated > 0 && (
					<p className="text-warning mb-2 ml-6 text-xs">
						{countLabel(undated, 'solve')} without a start time will be imported without
						checking for duplicates.
					</p>
				)}
				{hasEmptySessions && (
					<Checkbox
						text="Import empty sessions"
						checked={importEmptySessions}
						onCheckedChange={setImportEmptySessions}
					/>
				)}
				{needsReview && (
					<p className="text-warning mt-4 flex items-start gap-2 text-sm" role="alert">
						<Warning className="mt-0.5 size-4 shrink-0" />
						Choose an event for each unrecognized scramble type or remove the session.
					</p>
				)}
				{data.sessionIdEventTypeMap && (
					<div className="divide-tmo-module/15 border-tmo-module/15 mt-4 max-h-[45vh] divide-y overflow-y-auto border-y">
						{visible.map((session) => {
							const id = session.id!;
							const event = data.sessionIdEventTypeMap?.[id] ?? '';
							const source =
								data.sourceTypes &&
								(data.sourceTypes[id] || 'Missing scramble type');
							const rows = grouped.get(id) ?? [];
							const total = original.get(id)?.length ?? 0;
							return (
								<div
									className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
									key={id}
								>
									<label className="col-span-2 min-w-0 sm:col-span-1">
										<span className="text-text/65 mb-1 block text-xs">
											Session name
										</span>
										<Input
											value={session.name}
											onChange={(e) => updateSessionName(id, e.target.value)}
										/>
									</label>
									<div className="min-w-0">
										<div
											className="text-text/65 mb-1 truncate text-xs"
											title={source}
										>
											Event{source && ` · ${source}`}
										</div>
										{total ? (
											<EventPicker
												value={event}
												handlePrefix={event ? undefined : 'Choose event'}
												pickerProps={{
													fullWidth: true,
													triggerProps: {
														className:
															'w-full min-w-0 aria-invalid:border-warning aria-invalid:text-warning',
														'aria-invalid': !event,
													},
												}}
												onChange={(ct) => updateSessionEventType(id, ct.id)}
											/>
										) : (
											<div className="text-text/65 flex h-9 items-center text-sm">
												Empty session
											</div>
										)}
									</div>
									<Button
										variant="ghost"
										onClick={() => removeSession(id)}
										size="icon"
										aria-label={`Remove ${session.name}`}
									>
										<X />
									</Button>
									<div className="col-span-full">
										<SolveSummary solves={rows} skipped={total - rows.length} />
									</div>
								</div>
							);
						})}
					</div>
				)}
			</div>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div aria-live="polite">
					<div className="font-medium">
						{countLabel(solves.length, 'solve')} ·{' '}
						{countLabel(sessionsToImport.length, 'session')}
					</div>
					<div className="text-text/65 text-sm">
						{syncing
							? 'Checking saved solves…'
							: skipped
								? `${countLabel(skipped, 'duplicate')} skipped`
								: 'Existing sessions stay unchanged.'}
					</div>
				</div>
				<Button
					onClick={importData}
					size="lg"
					disabled={
						context.importing ||
						(!context.importLocked &&
							(syncing ||
								needsReview ||
								(!sessionsToImport.length && !solves.length)))
					}
					aria-busy={context.importing}
				>
					{context.importing
						? 'Importing…'
						: context.importLocked
							? 'Check import status'
							: 'Import data'}
					{context.importing ? <Spinner aria-hidden="true" /> : null}
				</Button>
			</div>
		</div>
	);
}
