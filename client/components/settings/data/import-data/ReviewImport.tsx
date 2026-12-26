import Checkbox from '@/components/common/Checkbox';
import EventPicker from '@/components/common/EventPicker';
import InputLegend from '@/components/common/inputs/input/InputLegend';
import {ImportDataContext, ImportDataType} from '@/components/settings/data/import-data/ImportData';
import ImportSection from '@/components/settings/data/import-data/ImportSection';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Separator} from '@/components/ui/separator';
import {Spinner} from '@/components/ui/spinner';
import {clearLocalData} from '@/db/persist/sync';
import {generateUUID} from '@/shared/code';
import {MAX_IMPORT_SESSIONS, MAX_IMPORT_SOLVES} from '@/shared/request_limits';
import {SolveInput} from '@/types/solve';
import {toastError} from '@/util/toast';
import {trpc} from '@/util/trpc';
import {TRPCClientError} from '@trpc/client';
import {X} from 'phosphor-react';
import React, {ReactNode, useContext, useRef, useState} from 'react';

export default function ReviewImport() {
	const context = useContext(ImportDataContext);
	const attempt = useRef<string | null>(null);
	const submitted = useRef<Parameters<typeof trpc.imports.run.mutate>[0] | null>(null);
	const running = useRef(false);
	const [importEmptySessions, setImportEmptySessions] = useState(false);

	const data = context.importableData;
	if (!data) {
		return null;
	}

	const sessionIdsWithSolves = new Set(data.solves.map((solve) => solve.session_id));
	const hasEmptySessions = data.sessions.some((session) => !sessionIdsWithSolves.has(session.id));
	const sessionsToImport = importEmptySessions
		? data.sessions
		: data.sessions.filter((session) => sessionIdsWithSolves.has(session.id));

	async function importData() {
		if (running.current) return;
		if (
			data.solves.length > MAX_IMPORT_SOLVES ||
			sessionsToImport.length > MAX_IMPORT_SESSIONS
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
			if (!attempt.current) {
				attempt.current = generateUUID();
				// Freeze the payload for retries, even if the review controls later change.
				submitted.current = JSON.parse(
					JSON.stringify({
						attemptId: attempt.current,
						source:
							context.importType === ImportDataType.CS_TIMER ? 'cstimer' : 'cubedesk',
						sessions: sessionsToImport,
						solves: data.solves,
					}),
				);
			}
			const result = await trpc.imports.run.mutate(submitted.current!);
			if (result.status === 'failed') {
				attempt.current = null;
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
			await clearLocalData();
			window.location.href = '/sessions';
		} catch (e) {
			if (
				e instanceof TRPCClientError &&
				(e.data?.code === 'BAD_REQUEST' || e.data?.code === 'PAYLOAD_TOO_LARGE')
			) {
				// Validation rejected the request before an attempt was accepted.
				attempt.current = null;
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

	function updateSessionName(sessionId: string, sessionName: string) {
		const sessions = data.sessions;
		for (const session of sessions) {
			if (session.id === sessionId) {
				session.name = sessionName;
				break;
			}
		}

		context.setImportableData({
			...data,
			sessions,
		});
	}

	function removeSession(sessionId: string) {
		const sessions = [...data.sessions];
		for (let i = 0; i < sessions.length; i += 1) {
			const session = sessions[i];
			if (session.id === sessionId) {
				sessions.splice(i, 1);
				break;
			}
		}

		const newSolves: SolveInput[] = [];
		for (const solve of data.solves) {
			if (solve.session_id !== sessionId) {
				newSolves.push(solve);
			}
		}

		context.setImportableData({
			...data,
			sessions,
			solves: newSolves,
		});
	}

	function updateSessionEventType(sessionId: string, eventType: string) {
		const newSessionId = {
			...data.sessionIdEventTypeMap,
			[sessionId]: eventType,
		};

		const solves = [...data.solves];
		for (const solve of solves) {
			if (solve.session_id === sessionId) {
				solve.event_type = eventType;
			}
		}

		context.setImportableData({
			...data,
			sessionIdEventTypeMap: newSessionId,
			solves,
		});
	}

	let sessionMapper: ReactNode[] = [];
	if (data.sessionIdEventTypeMap) {
		sessionMapper = sessionsToImport.map((session) => {
			const sessionId = session.id as string;
			const eventType = data.sessionIdEventTypeMap?.[sessionId];
			return (
				<div className="flex flex-row items-center justify-between" key={sessionId}>
					<div className="flex w-1/3 flex-row">
						<Input
							value={session.name || ''}
							onChange={(e) => updateSessionName(sessionId, e.target.value)}
							aria-label={'Session name'}
							className="mb-2"
						/>
					</div>
					<div className="flex w-1/3 flex-row justify-end">
						<EventPicker
							onChange={(ct) => updateSessionEventType(sessionId, ct.id)}
							value={eventType || ''}
						/>
					</div>
					<div className="flex w-1/3 flex-row justify-end">
						<Button
							variant="ghost"
							onClick={() => removeSession(sessionId)}
							size="icon"
							aria-label="Review Import"
						>
							<X />
						</Button>
					</div>
				</div>
			);
		});

		sessionMapper.splice(
			0,
			0,
			<div
				className="border-tmo-module/15 mt-[15px] mb-2 flex flex-row items-center justify-between border-t-2 pt-[15px]"
				key="session-header-row"
			>
				<div className="flex w-1/3 flex-row">
					<InputLegend text="Session Name" />
				</div>
				<div className="flex w-1/3 flex-row justify-end">
					<InputLegend text="Event Type" />
				</div>
				<div className="flex w-1/3 flex-row justify-end">
					<InputLegend text="Remove" />
				</div>
			</div>,
		);
	}

	return (
		<div>
			<Separator className="my-6" />
			<ImportSection
				title="Review & import"
				description="Please make sure that the number below look correct. Then click Import data!"
			>
				<div className="my-5">
					<h4 className="text-text mb-2.5 text-[1.1rem] font-bold">
						Solves:{' '}
						<span className="text-secondary">
							{data.solves.length.toLocaleString()}
						</span>
					</h4>
					<h4 className="text-text mb-2.5 text-[1.1rem] font-bold">
						Sessions:{' '}
						<span className="text-secondary">
							{sessionsToImport.length.toLocaleString()}
						</span>
					</h4>
					<div inert={context.importLocked}>
						{sessionMapper}
						{hasEmptySessions ? (
							<Checkbox
								text="Import empty sessions"
								checked={importEmptySessions}
								onCheckedChange={setImportEmptySessions}
							/>
						) : null}
					</div>
				</div>
				<Button
					variant="default"
					onClick={importData}
					size="lg"
					disabled={
						context.importing || (!sessionsToImport.length && !data.solves.length)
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
			</ImportSection>
		</div>
	);
}
