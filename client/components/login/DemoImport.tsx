import {Button} from '@/components/ui/button';
import {Combobox} from '@/components/ui/combobox';
import {Dialog, DialogContent, DialogHeader} from '@/components/ui/dialog';
import {Input} from '@/components/ui/input';
import {clearDemoSolves, loadDemoSolves} from '@/db/persist/demo';
import {getSolveDb} from '@/db/solves/init';
import {Solve} from '@/types/solve';
import {getSafeRedirect} from '@/util/auth/login';
import {getEventTypeName} from '@/util/cubes/util';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useMe} from '@/util/hooks/useMe';
import {useOnline} from '@/util/hooks/useOnline';
import {trpc} from '@/util/trpc';
import {TRPCClientError} from '@trpc/client';
import React, {createContext, useContext, useEffect, useRef, useState} from 'react';

type Completion = {mode: 'login' | 'signup'; redirect: string};
type Pending = {mode: Completion['mode']; redirect: string | null; solves: Solve[]};
const Context = createContext<{
	complete: (completion: Completion) => void;
	pending: boolean;
} | null>(null);

export function useDemoImport() {
	const context = useContext(Context);
	if (!context) throw new Error('Demo import requires the app provider');
	return context;
}

export function DemoImportProvider({children}: {children: React.ReactNode}) {
	const [pending, setPending] = useState<Pending | null>(null);
	const me = useMe();
	const appLoaded = useGeneral('app_loaded');
	const online = useOnline();
	const checkedLeftovers = useRef(false);

	useEffect(() => {
		if (
			!me ||
			!appLoaded ||
			!online ||
			checkedLeftovers.current ||
			window.location.pathname === '/account/danger-zone'
		)
			return;
		checkedLeftovers.current = true;
		void loadDemoSolves().then((solves) => {
			if (solves.length)
				setPending((current) => current ?? {mode: 'login', redirect: null, solves});
		});
	}, [me, appLoaded, online]);

	async function complete(completion: Completion) {
		const solves = await getDemoSolves();
		if (!solves.length) {
			window.location.href = getSafeRedirect(completion.redirect);
			return;
		}
		setPending({...completion, solves});
	}
	async function finish(imported: boolean) {
		if (!pending) return;
		await clearDemoSolves();
		if (pending.redirect !== null) window.location.href = getSafeRedirect(pending.redirect);
		else if (imported) window.location.reload();
		else setPending(null);
	}
	return (
		<Context.Provider value={{complete, pending: !!pending}}>
			{children}
			{pending && <DemoSolveImportDialog pending={pending} onComplete={finish} />}
		</Context.Provider>
	);
}

async function getDemoSolves() {
	const solves = new Map(
		getSolveDb()
			.find({demo_mode: true})
			.map((solve) => [solve.id, solve]),
	);
	for (const solve of await loadDemoSolves()) {
		if (!solves.has(solve.id)) solves.set(solve.id, solve);
	}
	return Array.from(solves.values());
}

export function DemoSolveImportDialog({
	pending,
	onComplete,
}: {
	pending: Pending;
	onComplete: (imported: boolean) => void;
}) {
	const counts = new Map<string, number>();
	let trainerCount = 0;
	for (const solve of pending.solves) {
		if (solve.trainer_name) {
			trainerCount++;
			continue;
		}
		counts.set(solve.event_type, (counts.get(solve.event_type) ?? 0) + 1);
	}
	const hasTimerSolves = counts.size > 0;
	const chooseSession = hasTimerSolves && pending.mode === 'login';
	const puzzleName = (id: string) => getEventTypeName(id) || id;
	const summary = Array.from(counts, ([id, count]) => `${count} × ${puzzleName(id)}`);
	if (trainerCount) summary.push(`${trainerCount} × Trainer`);
	const [name, setName] = useState(() =>
		counts.size === 1
			? `Demo ${puzzleName(Array.from(counts.keys())[0])} Session`
			: 'Demo Session',
	);
	const [destination, setDestination] = useState('new');
	const [sessions, setSessions] = useState<{id: string; name: string}[]>([]);
	const [loading, setLoading] = useState(chooseSession);
	const [loadError, setLoadError] = useState(false);
	const [error, setError] = useState('');
	const [saving, setSaving] = useState(false);
	const inFlight = useRef(false);
	// Freeze the request after the first attempt: a lost response may already have committed it.
	const request = useRef<Parameters<typeof trpc.demoSolve.import.mutate>[0] | null>(null);
	const nameId = React.useId();

	async function loadSessions() {
		setLoading(true);
		setLoadError(false);
		try {
			setSessions(await trpc.session.list.query());
		} catch (error) {
			if (error instanceof TRPCClientError && error.data?.code === 'FORBIDDEN') {
				window.location.replace('/');
				return;
			}
			setLoadError(true);
		} finally {
			setLoading(false);
		}
	}
	useEffect(() => {
		if (chooseSession) void loadSessions();
	}, [chooseSession]);

	async function importSolves() {
		if (inFlight.current) return;
		inFlight.current = true;
		setSaving(true);
		setError('');
		request.current ??= {
			solves: pending.solves.map((solve) => ({
				id: solve.id,
				raw_time: solve.raw_time ?? 0,
				event_type: solve.event_type,
				trainer_name: solve.trainer_name,
				training_session_id: solve.training_session_id,
				scramble: solve.scramble,
				started_at: solve.started_at,
				ended_at: solve.ended_at,
				dnf: solve.dnf,
				plus_two: solve.plus_two,
				notes: solve.notes,
				inspection_time: solve.inspection_time,
				is_smart_cube: solve.is_smart_cube,
				smart_turns: solve.smart_turns,
				smart_turn_count: solve.smart_turn_count,
				smart_timing_source: solve.smart_timing_source,
			})),
			destination: !hasTimerSolves
				? {kind: 'trainer'}
				: pending.mode === 'signup'
					? {kind: 'new', name: 'New Session'}
					: destination === 'new'
						? {kind: 'new', name: name.trim()}
						: {kind: 'existing', sessionId: destination},
		};
		try {
			await trpc.demoSolve.import.mutate(request.current);
			onComplete(true);
		} catch (err) {
			// Known validation failures did not commit; allow a different destination.
			if (err && typeof err === 'object' && 'data' in err) {
				const code = (err.data as {code?: string} | undefined)?.code;
				if (code === 'NOT_FOUND' || code === 'BAD_REQUEST') request.current = null;
			}
			setError(
				'Could not import solves. Your demo solves are still here. Please retry or discard them.',
			);
			setSaving(false);
			inFlight.current = false;
		}
	}
	return (
		<Dialog open>
			<DialogContent width={440} hideCloseButton closeOnEscape={false}>
				<DialogHeader
					title="Import demo solves?"
					description={
						`${pending.solves.length} ${pending.solves.length === 1 ? 'solve' : 'solves'} · ` +
						summary.join(', ')
					}
				/>
				<div className="flex flex-col gap-4">
					{trainerCount > 0 && (
						<p>
							Trainer solves will be saved with the cases you practiced. Favorites,
							learning progress and edits stay in this browser.
						</p>
					)}
					{hasTimerSolves && pending.mode === 'signup' && (
						<p>Save timer solves to your default session.</p>
					)}
					{chooseSession && (
						<>
							<Combobox
								label={
									trainerCount
										? 'Import timer solves into session'
										: 'Import into session'
								}
								value={destination}
								onValueChange={setDestination}
								disabled={saving || !!request.current || loading}
								options={[
									{value: 'new', text: 'Create a new session'},
									...sessions.map((session) => ({
										value: session.id,
										text: session.name,
									})),
								]}
							/>
							{destination === 'new' && (
								<div className="flex flex-col gap-2">
									<label htmlFor={nameId}>Session name</label>
									<Input
										id={nameId}
										value={name}
										maxLength={100}
										disabled={saving || !!request.current}
										onChange={(event) => setName(event.target.value)}
									/>
								</div>
							)}
							{loading && <p role="status">Loading sessions…</p>}
							{loadError && (
								<p role="alert">
									Could not load existing sessions.{' '}
									<Button
										variant="ghost"
										onClick={loadSessions}
										disabled={saving}
									>
										Retry
									</Button>
								</p>
							)}
						</>
					)}
					<p className="text-text/60 text-sm">Discarding removes these demo solves.</p>
					{error && (
						<p role="alert" className="text-sm">
							{error}
						</p>
					)}
					<div className="flex justify-end gap-2">
						<Button
							variant="outline"
							disabled={saving}
							onClick={() => onComplete(false)}
						>
							Discard solves
						</Button>
						<Button
							disabled={
								saving ||
								loading ||
								(destination === 'new' && chooseSession && !name.trim())
							}
							aria-busy={saving}
							onClick={importSolves}
						>
							{saving ? 'Importing…' : error ? 'Retry import' : 'Import solves'}
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
