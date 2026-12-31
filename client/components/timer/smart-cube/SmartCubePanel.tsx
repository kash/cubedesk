import type {ReconnectHint} from '@/components/timer/smart-cube/bluetooth/connect';
import SmartDevicePanel from '@/components/timer/common/SmartDevicePanel';
import Battery from '@/components/timer/smart-cube/battery/Battery';
import BluetoothStatus from '@/components/timer/smart-cube/bluetooth-status/BluetoothStatus';
import {useTimerContext} from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {resourceUri, SMART_CUBE_PREVIEW_PATH} from '@/util/storage';
import {Info} from 'phosphor-react';
import React, {ReactNode, Ref} from 'react';

interface Props {
	canvasRef?: Ref<HTMLCanvasElement>;
	menu?: ReactNode;
	onConnect?: () => Promise<void>;
	reconnectHint?: ReconnectHint;
}

function AutoReconnectHelp({hint}: {hint?: ReconnectHint}) {
	if (hint === 'wake') {
		return <span className="text-text/60 text-xs">Turn your cube to reconnect</span>;
	}
	if (hint === 'reload') {
		return (
			<span className="text-text/60 max-w-40 text-center text-xs">
				Reload once, then select your cube to restore auto-reconnect.
			</span>
		);
	}
	if (!navigator.bluetooth) return null;
	if (typeof navigator.bluetooth.getDevices === 'function') {
		return hint === 'setup' ? (
			<span className="text-text/60 text-xs">Select your cube again to reconnect</span>
		) : null;
	}

	return (
		<Popover>
			<PopoverTrigger asChild>
				<Button variant="ghost" size="xs" className="text-text/60 hover:text-text">
					<Info className="size-3.5" aria-hidden="true" />
					Auto-reconnect
				</Button>
			</PopoverTrigger>
			<PopoverContent aria-label="Auto-reconnect" className="text-sm leading-5">
				By default, Chrome requires you to select your cube again after a refresh. An
				optional Chrome flag lets CubeDesk reconnect automatically.{' '}
				<a
					href="/guides/bluetooth-troubleshooting#auto-reconnect"
					target="_blank"
					rel="noreferrer"
					className="text-primary underline underline-offset-2"
				>
					See setup steps
				</a>
			</PopoverContent>
		</Popover>
	);
}

export default function SmartCubePanel({canvasRef, menu, onConnect, reconnectHint}: Props) {
	const mobileMode = useGeneral('mobile_mode');
	const {smartCubeConnecting, smartCubeConnected, smartCubeBatteryLevel, smartCubePuzzle} =
		useTimerContext();
	const status = smartCubeConnecting
		? 'connecting'
		: smartCubeConnected
			? 'connected'
			: 'disconnected';

	return (
		<SmartDevicePanel
			visual={
				<div
					className={cn(
						'short:[zoom:0.25] mt-[-8%] mb-[-8%] size-[400px] transition-[filter,opacity] duration-300',
						{
							'[zoom:0.4]': !mobileMode,
							'[zoom:0.26]': mobileMode,
							'opacity-50 grayscale': !smartCubeConnected,
						},
					)}
				>
					{canvasRef && smartCubePuzzle ? (
						<canvas ref={canvasRef} className="size-full" />
					) : (
						<img
							src={resourceUri(SMART_CUBE_PREVIEW_PATH)}
							alt=""
							className="size-full"
						/>
					)}
				</div>
			}
			controls={
				<>
					{status === 'connected' && smartCubeBatteryLevel !== undefined && (
						<Battery level={smartCubeBatteryLevel} />
					)}
					<BluetoothStatus status={status} />
					{menu ?? <div className="size-9" />}
				</>
			}
			connected={smartCubeConnected}
			connecting={smartCubeConnecting}
			onConnect={onConnect}
			reconnectHint={onConnect && <AutoReconnectHelp hint={reconnectHint} />}
		/>
	);
}
