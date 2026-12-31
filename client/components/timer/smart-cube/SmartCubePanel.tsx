import SmartDevicePanel from '@/components/timer/common/SmartDevicePanel';
import Battery from '@/components/timer/smart-cube/battery/Battery';
import BluetoothStatus from '@/components/timer/smart-cube/bluetooth-status/BluetoothStatus';
import {useTimerContext} from '@/components/timer/Timer';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {resourceUri, SMART_CUBE_PREVIEW_PATH} from '@/util/storage';
import React, {ReactNode, Ref} from 'react';

interface Props {
	canvasRef?: Ref<HTMLCanvasElement>;
	menu?: ReactNode;
	onConnect?: () => Promise<void>;
	reconnecting?: boolean;
}

export default function SmartCubePanel({canvasRef, menu, onConnect, reconnecting}: Props) {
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
					{status === 'connected' && <Battery level={smartCubeBatteryLevel ?? 0} />}
					<BluetoothStatus status={status} />
					{menu ?? <div className="size-9" />}
				</>
			}
			connected={smartCubeConnected}
			connecting={smartCubeConnecting}
			onConnect={onConnect}
			reconnectHint={reconnecting ? 'Turn your cube to reconnect' : undefined}
		/>
	);
}
