import StackMatPicker from '@/components/settings/stackmat-picker/StackMatPicker';
import {DeviceSetup, PairingControls} from '@/components/timer/@types/interfaces';
import {Dialog, DialogContent, DialogTitle} from '@/components/ui/dialog';
import {Spinner} from '@/components/ui/spinner';
import {AllSettings, getSetting} from '@/db/settings/query';
import {setSetting} from '@/db/settings/update';
import {useSettings} from '@/util/hooks/useSettings';
import {isSmartCubeEvent} from '@/util/smart-cube/puzzle';
import {ArrowRight, ArrowUpRight, Bluetooth, CheckCircle} from 'phosphor-react';
import React, {ReactNode, useCallback, useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {KeyboardIcon, SmartCubeIcon, SmartTimerIcon, StackMatIcon} from './DeviceIcons';

const SLOW_PAIRING_MS = 10_000;

function DeviceActions({status, children}: {status?: ReactNode; children: ReactNode}) {
	return (
		<>
			<div className="mt-3 flex min-h-9 max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
				{status}
				<a
					href="/supported-devices"
					target="_blank"
					rel="noreferrer"
					className="inline-flex items-center gap-1.5 rounded-sm text-sm text-white/75 hover:text-white"
				>
					Supported devices <ArrowUpRight size={14} />
				</a>
			</div>
			{children}
		</>
	);
}

function PairDevice({
	input,
	connected,
	connecting,
	onConnect,
	onContinue,
}: PairingControls & {input: 'smart' | 'smarttimer'; onContinue: () => void}) {
	const [attempt, setAttempt] = useState<'idle' | 'pending' | 'finished'>('idle');
	const [slow, setSlow] = useState(false);
	const busy = connecting || attempt === 'pending';
	const canSkip = busy ? slow : attempt === 'finished';

	useEffect(() => {
		const next = connected ? input : 'keyboard';
		if (getSetting('timer_type') !== next) setSetting('timer_type', next);
	}, [connected, input]);

	useEffect(() => {
		if (!busy) return;
		const timeout = setTimeout(() => setSlow(true), SLOW_PAIRING_MS);
		return () => clearTimeout(timeout);
	}, [busy]);

	async function connect() {
		setSlow(false);
		setAttempt('pending');
		try {
			await onConnect();
		} finally {
			setAttempt('finished');
		}
	}

	let status: ReactNode;
	if (connected) {
		status = (
			<span role="status" className="inline-flex items-center gap-1.5 text-emerald-300">
				<CheckCircle size={18} weight="fill" /> Connected
			</span>
		);
	} else if (canSkip) {
		status = busy ? (
			<span role="status" className="inline-flex items-center gap-1.5">
				<Spinner /> Connecting…
			</span>
		) : (
			<button
				className="rounded-full border border-white/35 bg-white/15 px-4 py-1.5 font-medium hover:bg-white/20"
				onClick={connect}
			>
				Try again
			</button>
		);
	}

	return (
		<DeviceActions status={status}>
			{connected || canSkip ? (
				<button className="welcome-primary" onClick={onContinue}>
					{connected ? 'Continue' : 'Skip pairing'}
					<ArrowRight aria-hidden size={19} weight="bold" />
				</button>
			) : (
				<button
					className="welcome-primary"
					onClick={connect}
					disabled={busy}
					aria-busy={busy}
				>
					{busy ? <Spinner /> : <Bluetooth aria-hidden size={20} weight="bold" />}
					{busy ? 'Connecting…' : 'Connect'}
				</button>
			)}
		</DeviceActions>
	);
}

export default function DeviceStep({
	setDeviceSetup,
	onContinue,
}: {
	setDeviceSetup: (setup: DeviceSetup | null) => void;
	onContinue: () => void;
}) {
	const [pickerOpen, setPickerOpen] = useState(false);
	const [input, setInput] = useState(() => getSetting('timer_type'));
	const attachControls = useCallback(
		(slot: HTMLDivElement | null) => {
			if (!slot || input === 'keyboard') {
				setDeviceSetup(null);
			} else if (input === 'stackmat') {
				setDeviceSetup({input, slot});
			} else {
				setDeviceSetup({
					input,
					renderControls: (controls) =>
						createPortal(
							<PairDevice {...controls} input={input} onContinue={onContinue} />,
							slot,
						),
				});
			}
		},
		[input, onContinue, setDeviceSetup],
	);

	const event = useSettings('event_type');
	const compatible = isSmartCubeEvent(event);
	const options = [
		{
			type: 'keyboard',
			icon: KeyboardIcon,
			name: 'Keyboard or touch',
			detail: 'Space bar or tap',
		},
		{
			type: 'smart',
			icon: SmartCubeIcon,
			name: 'Smart cube',
			detail: compatible ? 'Bluetooth' : 'Bluetooth · 2×2 or 3×3',
		},
		{
			type: 'stackmat',
			icon: StackMatIcon,
			name: 'StackMat',
			detail: input === 'stackmat' ? 'Change input' : 'Audio cable',
		},
		{
			type: 'smarttimer',
			icon: SmartTimerIcon,
			name: 'Smart timer',
			detail: 'Bluetooth',
		},
	] as const;

	function select(type: AllSettings['timer_type']) {
		if (type === 'stackmat') {
			setPickerOpen(true);
			return;
		}
		if (type === input) return;
		setSetting('timer_type', 'keyboard');
		setInput(type);
	}

	return (
		<>
			<DialogTitle className="welcome-title text-[clamp(26px,4.5vw,34px)] leading-[1.1] tracking-[-0.035em]">
				How do you time your solves?
			</DialogTitle>
			<div className="mt-5 grid w-full max-w-[304px] grid-cols-2 gap-3">
				{options.map(({type, name, detail, icon: Icon}) => (
					<button
						key={type}
						className="welcome-option relative flex aspect-square w-full flex-col items-center justify-center gap-1"
						aria-pressed={input === type}
						onClick={() => select(type)}
					>
						{input === type && (
							<CheckCircle
								aria-hidden
								weight="fill"
								size={18}
								className="absolute top-2 right-2 text-white"
							/>
						)}
						<div
							aria-hidden
							className="mb-1 aspect-[8/5] w-[72%] drop-shadow-[0_4px_5px_rgba(0,0,0,0.4)]"
						>
							<Icon />
						</div>
						<span className="text-[clamp(12px,3.7vw,14px)] leading-tight font-semibold tracking-tight">
							{name}
						</span>
						<span className="text-xs font-normal text-white/65">{detail}</span>
					</button>
				))}
			</div>
			{input === 'smart' || input === 'smarttimer' ? (
				<div
					ref={attachControls}
					className="welcome-connection flex min-h-[116px] w-full flex-col items-center"
				/>
			) : (
				<DeviceActions
					status={input === 'stackmat' && <div role="status" ref={attachControls} />}
				>
					<button className="welcome-primary" onClick={onContinue}>
						Continue <ArrowRight aria-hidden size={19} weight="bold" />
					</button>
				</DeviceActions>
			)}
			<Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
				<DialogContent>
					<StackMatPicker
						onComplete={() => {
							setInput('stackmat');
							setPickerOpen(false);
						}}
					/>
				</DialogContent>
			</Dialog>
		</>
	);
}
