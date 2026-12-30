import {LogoLockup} from '@/components/common/Logo';
import {initAllSolves} from '@/components/layout/init';
import {findPage} from '@/components/layout/Routes';
import ImportData, {
	ImportDataType,
	ImportResult,
} from '@/components/settings/data/import-data/ImportData';
import {countLabel} from '@/components/settings/data/import-data/SolveSummary';
import {DeviceSetup} from '@/components/timer/@types/interfaces';
import {Dialog, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {useSolveSyncState} from '@/db/persist/sync-status';
import {LINKED_SERVICES} from '@/shared/integration';
import {api} from '@/util/api';
import {getRedirectLink} from '@/util/auth/login';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useSettings} from '@/util/hooks/useSettings';
import {ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle, UploadSimple} from 'phosphor-react';
import React, {useCallback, useRef, useState} from 'react';
import {useHistory} from 'react-router-dom';
import DeviceStep from './DeviceStep';
import Midnight from './Midnight';
import PuzzleStep from './PuzzleStep';
import WelcomeCube from './WelcomeCube';
import './welcome.css';

const steps = ['Welcome', 'Puzzle', 'Timer input', 'Solve history', 'Ready'] as const;

export default function Welcome({
	setDeviceSetup,
}: {
	setDeviceSetup: (setup: DeviceSetup | null) => void;
}) {
	const history = useHistory();
	const scrollArea = useRef<HTMLDivElement>(null);
	const [step, setStep] = useState(0);
	const [importOpen, setImportOpen] = useState(false);
	const [imported, setImported] = useState<ImportResult | null>(null);
	const syncing = useSolveSyncState() !== 'idle';
	const utils = api.useUtils();
	const dismissDiscord = api.user.dismissDiscordPrompt.useMutation();
	const destination = new URL(getRedirectLink(), window.location.origin);
	const route = findPage(destination.pathname);
	const authPage = route && ['/login', '/signup', '/forgot'].includes(route.path);
	const openTimer = authPage || route?.path === '/';
	const current = steps[step];
	const last = current === 'Ready';

	function finish() {
		if (route?.path === '/') destination.searchParams.delete('welcome');
		if (
			imported &&
			route?.path === '/settings/data' &&
			destination.searchParams.get('import') === 'cstimer'
		) {
			destination.searchParams.delete('import');
		}
		if (authPage) history.replace('/');
		else if (route)
			history.replace(destination.pathname + destination.search + destination.hash);
		else window.location.replace(destination.href);
	}

	const goTo = useCallback((index: number) => {
		scrollArea.current?.scrollTo(0, 0);
		scrollArea.current?.focus({preventScroll: true});
		setStep(index);
	}, []);

	const next = useCallback(() => goTo(step + 1), [goTo, step]);

	function onImported(result: ImportResult) {
		setImportOpen(false);
		setImported(result);
		if (result.savedSolves) utils.user.importPrompt.setData(undefined, {visible: false});
		void initAllSolves();
	}

	const offerImport = current === 'Solve history' && !imported;
	let action = 'Continue';
	if (current === 'Welcome') action = 'Get started';
	if (offerImport) action = syncing ? 'Syncing solves…' : 'Import from csTimer';
	if (last) action = openTimer ? 'Start solving' : 'Finish setup';

	function advance() {
		if (last) finish();
		else if (offerImport) setImportOpen(true);
		else next();
	}

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) finish();
			}}
		>
			<DialogContent
				closeOnEscape
				overflowHidden
				noPadding
				hideCloseButton
				aria-describedby={undefined}
				onOpenAutoFocus={(event) => {
					event.preventDefault();
					scrollArea.current?.focus({preventScroll: true});
				}}
				className="absolute inset-0 m-auto h-[680px] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[760px] rounded-3xl border-white/15 bg-[#0b0b0d] text-white shadow-2xl sm:h-[620px]"
			>
				<Midnight />
				<div
					className="welcome relative flex h-full flex-col overflow-y-auto"
					ref={scrollArea}
					tabIndex={-1}
				>
					<div className="sr-only" aria-live="polite">
						Step {step + 1} of {steps.length}, {current}
					</div>
					<header className="flex shrink-0 items-center justify-between">
						<div className="w-[100px] sm:w-[112px]">
							<LogoLockup />
						</div>
						{!last && (
							<button className="welcome-quiet" onClick={finish}>
								Skip setup <ArrowRight aria-hidden size={16} />
							</button>
						)}
					</header>
					<div className="my-auto flex w-full shrink-0 justify-center px-4 py-2 text-center sm:px-8">
						<div
							key={step}
							className="welcome-step flex w-full max-w-[660px] flex-col items-center"
						>
							{current === 'Welcome' && (
								<>
									<WelcomeCube />
									<DialogTitle className="welcome-title text-[clamp(32px,6vw,44px)] leading-[1.1] tracking-[-0.044em]">
										Welcome to CubeDesk
									</DialogTitle>
									<p className="welcome-copy">
										Let’s set up your timer for your first solve.
									</p>
								</>
							)}
							{current === 'Puzzle' && <PuzzleStep />}
							{current === 'Timer input' && (
								<DeviceStep setDeviceSetup={setDeviceSetup} onContinue={next} />
							)}
							{current === 'Solve history' && (
								<>
									<div className="welcome-icon">
										{imported ? (
											<CheckCircle weight="duotone" />
										) : (
											<UploadSimple weight="duotone" />
										)}
									</div>
									<DialogTitle className="welcome-title text-[clamp(26px,4.5vw,34px)] leading-[1.1] tracking-[-0.035em]">
										{imported ? 'Import complete' : 'Coming from csTimer?'}
									</DialogTitle>
									<p className="welcome-copy max-w-[440px]">
										{imported
											? `${countLabel(imported.savedSolves, 'solve')} and ${countLabel(imported.savedSessions, 'session')} added. You can find them in Sessions.`
											: 'Bring your sessions, times, and personal bests with you. You can review everything before importing.'}
									</p>
								</>
							)}
							{last && (
								<>
									<WelcomeCube solved />
									<DialogTitle className="welcome-title text-[clamp(26px,4.5vw,34px)] leading-[1.1] tracking-[-0.035em]">
										You’re all set!
									</DialogTitle>
									<p className="welcome-copy max-w-[440px]">
										<TimerTip />
									</p>
								</>
							)}
							{current !== 'Timer input' && (
								<button
									className="welcome-primary"
									onClick={advance}
									disabled={offerImport && syncing}
								>
									{action}
									<ArrowRight aria-hidden size={19} weight="bold" />
								</button>
							)}
							{offerImport && (
								<button className="welcome-quiet mt-4" onClick={next}>
									Skip for now
								</button>
							)}
							{last && (
								<div className="mt-5 flex flex-wrap items-center justify-center gap-1.5 text-sm text-white/65">
									Need a hand?
									<a
										className="inline-flex items-center gap-1.5 rounded-sm text-white/90 hover:underline"
										href="https://discord.gg/wdVbhDnsQV"
										target="_blank"
										rel="noreferrer"
										onClick={() => dismissDiscord.mutate()}
									>
										<img
											className="w-5 shrink-0"
											src={LINKED_SERVICES.discord.logoSrc}
											alt=""
										/>{' '}
										Join our Discord
										<ArrowUpRight size={13} />
									</a>
								</div>
							)}
						</div>
					</div>
					<footer className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center">
						{step > 0 && (
							<button
								className="welcome-quiet justify-self-start"
								onClick={() => goTo(step - 1)}
							>
								<ArrowLeft aria-hidden size={16} /> Back
							</button>
						)}
						<div className="col-start-2 flex items-center gap-2" aria-hidden>
							{steps.map((name, index) => (
								<span
									key={name}
									className={cn(
										'h-1.5 rounded-full transition-all motion-reduce:transition-none',
										{
											'w-6 bg-white': step === index,
											'w-1.5 bg-white/65': index < step,
											'w-1.5 bg-white/25': index > step,
										},
									)}
								/>
							))}
						</div>
					</footer>
					<Dialog open={importOpen} onOpenChange={setImportOpen}>
						{importOpen && (
							<ImportData
								importType={ImportDataType.CS_TIMER}
								onImported={onImported}
							/>
						)}
					</Dialog>
				</div>
			</DialogContent>
		</Dialog>
	);
}

function TimerTip() {
	const input = useSettings('timer_type');
	const inspection = useSettings('inspection');
	const mobile = useGeneral('mobile_mode');

	if (input === 'smart')
		return 'With your cube connected, follow the scramble. Your next turn starts the timer.';
	if (input === 'smarttimer')
		return 'Start and stop your Bluetooth timer as usual. CubeDesk records your times automatically.';
	if (input === 'stackmat')
		return 'Reset your StackMat and place your hands on the sensors to get ready.';
	if (inspection)
		return mobile
			? 'Tap the timer to start inspection. Then hold until it turns green and release to start.'
			: 'Press Space to start inspection. Then hold Space until the timer turns green and release to start.';
	return mobile
		? 'Hold the timer until it turns green. Release to start and tap again to stop.'
		: 'Hold Space until the timer turns green. Release to start and press any key to stop.';
}
