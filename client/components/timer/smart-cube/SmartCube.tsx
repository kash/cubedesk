import ActionMenu from '@/components/common/inputs/ActionMenu';
import BluetoothErrorMessage from '@/components/timer/common/BluetoothErrorMessage';
import {endTimer, startTimer} from '@/components/timer/helpers/events';
import {setTimerParams} from '@/components/timer/helpers/params';
import {smartCubeMismatched} from '@/components/timer/helpers/util';
import Connect from '@/components/timer/smart-cube/bluetooth/connect';
import {
	MacAddressRequestReason,
	MacAddressResponse,
	PendingSmartDevice,
} from '@/components/timer/smart-cube/bluetooth/smart_cube';
import MacAddressPrompt from '@/components/timer/smart-cube/mac-address/MacAddressPrompt';
import ManageSmartCubes from '@/components/timer/smart-cube/manage-smart-cubes/ManageSmartCubes';
import {preflightChecks} from '@/components/timer/smart-cube/preflight';
import SmartCubePanel from '@/components/timer/smart-cube/SmartCubePanel';
import SolveCheck from '@/components/timer/smart-cube/solve-check/SolveCheck';
import RubiksCube, {materials} from '@/components/timer/smart-cube/visual';
import {ITimerContext, useTimerContext} from '@/components/timer/Timer';
import {Dialog, DialogContent, DialogHeader} from '@/components/ui/dialog';
import {appendGyroTail} from '@/db/persist/practice';
import {getSetting} from '@/db/settings/query';
import {setEventType, setSetting} from '@/db/settings/update';
import {generateUUID} from '@/shared/code';
import {encodeSmartGyro, smartGyroToBase64} from '@/shared/smart_gyro';
import {encodeSmartTurns} from '@/shared/smart_turns';
import {isBluetoothAvailable} from '@/util/smart-cube/bluetooth';
import {turnTimes} from '@/util/smart-cube/clock';
import GyroRecorder from '@/util/smart-cube/gyro_recorder';
import {SMART_PUZZLES, SmartPuzzle} from '@/util/smart-cube/puzzle';
import {getTimerStore} from '@/util/store/getTimer';
import {toastError} from '@/util/toast';
import Cube from 'cubejs';
import {DotsThree} from 'phosphor-react';
import React, {useCallback, useEffect, useImperativeHandle, useRef, useState} from 'react';

const SOLVED_STATE = new Cube().asString();
const GYRO_LEAD_IN_MS = 15_000;
const SCRAMBLE_TAIL_TURNS = 8;

function finishSmartSolve(
	context: ITimerContext,
	gyro: GyroRecorder,
	scrambled: ITimerContext['smartTurns'],
	solution: ITimerContext['smartTurns'],
	manual?: {start: number; end: number},
) {
	const {times, source} = turnTimes([...scrambled, ...solution], scrambled.length);
	const moved = times.slice(scrambled.length);
	const offsets = moved.map((time) => time - moved[0]);
	const origin = manual?.start ?? moved[0];
	const start = Math.round(origin);
	const turnDuration = Math.round(offsets[offsets.length - 1]);
	const duration = manual ? manual.end - start : turnDuration;
	const inspectionStart = times[scrambled.length - 1] ?? origin;
	const orientations = gyro.between(
		Math.max(inspectionStart, moved[0] - GYRO_LEAD_IN_MS),
		moved[moved.length - 1],
		moved[0],
	);
	gyro.release();
	const id = generateUUID();
	if (
		orientations.length > 1 &&
		!context.incognito &&
		!context.demoMode &&
		!context.onWarmupTime &&
		!context.onSolve
	) {
		gyro.captureTail(moved[0], turnDuration, (tail) => {
			void appendGyroTail(id, tail).catch((error) =>
				console.warn('Could not save post-solve gyro data', error),
			);
		});
	}
	endTimer({...context, timeStartedAt: new Date(start)}, duration, {
		id,
		ended_at: start + duration,
		inspection_time: Math.max(0, Math.round(origin - inspectionStart)) / 1000,
		smart_device_id: context.smartDeviceId,
		smart_timing_source: source,
		is_smart_cube: true,
		smart_turn_count: solution.length,
		smart_turns: encodeSmartTurns(
			solution.map((solved, index) => ({
				turn: solved.turn,
				completedAt: offsets[index],
			})),
		),
		smart_gyro:
			orientations.length > 1 ? smartGyroToBase64(encodeSmartGyro(orientations)) : null,
	});
}

export default function SmartCube() {
	const [bluetoothErrorMessageDialog, setBluetoothErrorMessageDialog] = React.useState<{
		props: Record<string, never>;
	} | null>(null);
	const [manageSmartCubesDialog, setManageSmartCubesDialog] = React.useState<{
		props: Record<string, never>;
		title: React.ReactNode;
	} | null>(null);

	const context = useTimerContext();
	const {smartCubeOnly} = context;

	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const cube = useRef<RubiksCube | null>(null);
	const cubejs = useRef(new Cube());
	// Applied to cubejs and the visual, so a render only applies the turns that came after it
	const lastAppliedTurn = useRef<(typeof context.smartTurns)[number] | null>(null);
	const [pendingDevice, setPendingDevice] = useState<PendingSmartDevice | null>(null);
	const confirmationRef = useRef<((confirmed: boolean) => void) | null>(null);
	const [macAddressRequest, setMacAddressRequest] = useState<MacAddressRequestReason | null>(
		null,
	);
	const macAddressResponseRef = useRef<((response: MacAddressResponse) => void) | null>(null);
	const mountedRef = useRef(true);
	const [reconnecting, setReconnecting] = useState(false);
	const [hasGyro, setHasGyro] = useState(false);
	const scrambleCompletedAt = useRef<typeof context.smartTurns | null>(null);
	const inspectedFrom = useRef<typeof context.smartTurns>([]);
	const [gyro] = useState(() => new GyroRecorder());
	const [connection] = useState(
		() =>
			new Connect({
				isActive: () => mountedRef.current,
				confirmSolved: (device) =>
					new Promise<boolean>((resolve) => {
						confirmationRef.current?.(false);
						confirmationRef.current = resolve;
						setPendingDevice(device);
					}),
				onInitialState: (facelets, puzzleId) => applyCubeState(facelets, puzzleId),
				onOrientation: (orientation, receivedAt) => {
					setHasGyro(true);
					cube.current?.setOrientation(orientation);
					gyro.record(orientation, receivedAt);
				},
				requestMacAddress: (reason) =>
					new Promise<MacAddressResponse>((resolve) => {
						macAddressResponseRef.current?.({action: 'cancel'});
						macAddressResponseRef.current = resolve;
						setMacAddressRequest(reason);
					}),
				onDisconnected: () => {
					confirmationRef.current?.(false);
					confirmationRef.current = null;
					macAddressResponseRef.current?.({action: 'cancel'});
					macAddressResponseRef.current = null;
					if (mountedRef.current) {
						setPendingDevice(null);
						setMacAddressRequest(null);
						setHasGyro(false);
					}
					cube.current?.dispose();
					cube.current = null;
					cubejs.current = new Cube();
					lastAppliedTurn.current = null;
					scrambleCompletedAt.current = null;
					inspectedFrom.current = [];
					gyro.clear();
					if (
						getTimerStore('smartCubeConnected') &&
						getTimerStore('solving') &&
						(smartCubeOnly || !getSetting('use_space_with_smart_cube'))
					) {
						setTimerParams({solving: false, timeStartedAt: null, finalTime: -1});
					}
					setTimerParams({
						smartCanStart: false,
						smartDeviceId: '',
						smartCurrentState: SOLVED_STATE,
						smartSolvedState: SOLVED_STATE,
						smartTurns: [],
						smartCubeBatteryLevel: undefined,
						smartCubeConnecting: false,
						smartCubeConnected: false,
						smartCubeNeedsSolve: false,
						smartCubePuzzle: null,
					});
				},
			}),
	);

	const {
		scramble,
		smartTurns,
		useSpaceWithSmartCube,
		smartSolvedState,
		smartCubeConnected,
		smartCubeNeedsSolve,
		smartCubePuzzle,
		timeStartedAt,
	} = context;
	const puzzle = SMART_PUZZLES[smartCubePuzzle ?? '333'];

	const initVisualCube = useCallback((state: string, size: number) => {
		if (canvasRef.current) {
			// Keep the gyroscope calibration when the cube is rebuilt
			const orientationBasis = cube.current?.orientationBasis ?? null;
			cube.current?.dispose();
			cube.current = new RubiksCube(
				canvasRef.current,
				materials.classic,
				window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 80,
				'100%',
				'100%',
				state,
				size,
			);
			cube.current.orientationBasis = orientationBasis;
		}
	}, []);

	useEffect(() => {
		mountedRef.current = true;
		connection
			.autoReconnect(() => setReconnecting(true))
			.finally(() => {
				if (mountedRef.current) setReconnecting(false);
			});

		return () => {
			connection.disconnect();
			mountedRef.current = false;
		};
	}, [connection]);

	useEffect(() => {
		if (scrambleCompletedAt.current === null) return;
		scrambleCompletedAt.current = null;
		setTimerParams({
			smartCanStart: false,
			smartCubeNeedsSolve: !puzzle.isSolved(cubejs.current.asString(), smartSolvedState),
		});
	}, [scramble, context.eventType, puzzle, smartSolvedState, useSpaceWithSmartCube]);

	const beginRecording = useCallback(
		(scrambled: ITimerContext['smartTurns'], start: Date) => {
			inspectedFrom.current = scrambled;
			scrambleCompletedAt.current = null;
			gyro.hold(
				Math.max(
					scrambled[scrambled.length - 1].completedAt.getTime(),
					start.getTime() - GYRO_LEAD_IN_MS,
				),
			);
		},
		[gyro],
	);

	useEffect(() => {
		if (!useSpaceWithSmartCube || !smartCubeConnected) return;
		if (timeStartedAt && scrambleCompletedAt.current) {
			beginRecording(scrambleCompletedAt.current, timeStartedAt);
			setTimerParams({smartCanStart: false, smartTurns: []});
		} else if (!timeStartedAt && inspectedFrom.current.length) {
			gyro.release();
			inspectedFrom.current = [];
			setTimerParams({
				smartTurns: [],
				smartCubeNeedsSolve: !puzzle.isSolved(cubejs.current.asString(), smartSolvedState),
			});
		}
	}, [
		beginRecording,
		gyro,
		puzzle,
		smartCubeConnected,
		smartSolvedState,
		timeStartedAt,
		useSpaceWithSmartCube,
	]);

	useImperativeHandle(context.stopSmartCube, () => () => {
		if (!timeStartedAt || !inspectedFrom.current.length || !smartTurns.length) {
			endTimer(context);
			return;
		}
		finishSmartSolve(context, gyro, inspectedFrom.current, smartTurns, {
			start: timeStartedAt.getTime(),
			end: Date.now(),
		});
	});

	useEffect(() => {
		// Turns that arrive together, like both faces of a slice move, render once, so apply every turn since the last one
		if (!smartCubeConnected || !smartTurns.length) return;
		const first = lastAppliedTurn.current ? smartTurns.indexOf(lastAppliedTurn.current) + 1 : 0;
		if (first === smartTurns.length) return;
		lastAppliedTurn.current = smartTurns[smartTurns.length - 1];

		let startedAt = timeStartedAt;
		if (!startedAt) gyro.release();
		let needsSolve = smartCubeNeedsSolve;
		let firstPendingTurn = 0;
		const canTime = !context.disabled && !smartCubeMismatched(context);
		for (let i = first; i < smartTurns.length; i++) {
			const smartTurn = smartTurns[i];
			const {turn, completedAt} = smartTurn;
			gyro.stopTail(completedAt.getTime());
			cubejs.current.move(turn);
			execTurn(turn);

			const solved = puzzle.isSolved(cubejs.current.asString(), smartSolvedState);
			if (needsSolve) {
				if (solved) {
					needsSolve = false;
					firstPendingTurn = i + 1;
				}
				continue;
			}
			if (!canTime) {
				if (solved) firstPendingTurn = i + 1;
				continue;
			}

			if (!startedAt && scramble) {
				if (!useSpaceWithSmartCube && scrambleCompletedAt.current !== null) {
					beginRecording(scrambleCompletedAt.current, completedAt);
					startedAt = completedAt;
					startTimer(startedAt);
				} else if (preflightChecks(smartTurns.slice(firstPendingTurn, i + 1), scramble)) {
					scrambleCompletedAt.current = smartTurns.slice(
						Math.max(firstPendingTurn, i + 1 - SCRAMBLE_TAIL_TURNS),
						i + 1,
					);
					if (!useSpaceWithSmartCube) firstPendingTurn = i + 1;
					continue;
				} else {
					scrambleCompletedAt.current = null;
				}
			}
			if (!solved || (useSpaceWithSmartCube && startedAt)) continue;
			if (startedAt) {
				finishSmartSolve(
					context,
					gyro,
					inspectedFrom.current,
					smartTurns.slice(firstPendingTurn, i + 1),
				);
				inspectedFrom.current = [];
				startedAt = null;
			}
			firstPendingTurn = i + 1;
		}
		const ready = scrambleCompletedAt.current !== null;
		if (firstPendingTurn || ready !== context.smartCanStart) {
			setTimerParams({
				smartTurns: smartTurns.slice(firstPendingTurn),
				smartCubeNeedsSolve: needsSolve,
				smartCanStart: ready,
			});
		}
	}, [
		beginRecording,
		context,
		gyro,
		puzzle,
		scramble,
		smartCubeConnected,
		smartCubeNeedsSolve,
		smartSolvedState,
		smartTurns,
		timeStartedAt,
		useSpaceWithSmartCube,
	]);

	const practiceEvent = useRef(context.incognito?.setEventType);
	useEffect(() => {
		practiceEvent.current = context.incognito?.setEventType;
	}, [context.incognito]);

	// Time the connected cube's puzzle, and redraw the visual at its size
	useEffect(() => {
		if (!smartCubePuzzle) return;
		if (practiceEvent.current) {
			practiceEvent.current(smartCubePuzzle);
		} else if (!smartCubeOnly && smartCubePuzzle !== getSetting('event_type')) {
			if (getSetting('locked_scramble')) setSetting('locked_scramble', null);
			setTimerParams({scrambleLocked: false, scramble: '', previousScramble: undefined});
			setEventType(smartCubePuzzle);
		}
		initVisualCube(cubejs.current.asString(), puzzle.size);
	}, [smartCubeOnly, smartCubePuzzle, puzzle.size, initVisualCube]);

	// The cube's reported state replaces the assumed solved one, so tracking starts from reality
	function applyCubeState(facelets: string, puzzleId: SmartPuzzle) {
		const {isSolved, size} = SMART_PUZZLES[puzzleId];
		cubejs.current = Cube.fromString(facelets);
		lastAppliedTurn.current = null;
		scrambleCompletedAt.current = null;
		setTimerParams({
			smartCanStart: false,
			smartCubePuzzle: puzzleId,
			smartCurrentState: facelets,
			smartSolvedState: SOLVED_STATE,
			smartTurns: [],
			smartCubeNeedsSolve: !isSolved(facelets, SOLVED_STATE),
		});
		initVisualCube(facelets, size);
	}

	function execTurn(turn: string) {
		if (!cube.current) {
			return;
		}

		const prime = !(turn.indexOf("'") > -1);
		switch (turn.replace(/'|\s/g, '')) {
			case 'R': {
				cube.current.R(prime);
				break;
			}
			case 'L': {
				cube.current.L(!prime);
				break;
			}
			case 'D': {
				cube.current.D(!prime);
				break;
			}
			case 'F': {
				cube.current.F(prime);
				break;
			}
			case 'U': {
				cube.current.U(prime);
				break;
			}
			case 'B': {
				cube.current.B(!prime);
				break;
			}
			case 'x': {
				cube.current.x(prime);
				break;
			}
			case 'y': {
				cube.current.y(prime);
				break;
			}
			case 'z': {
				cube.current.z(prime);
				break;
			}
		}
	}

	async function connectBluetooth() {
		try {
			if (await isBluetoothAvailable()) {
				await connection.connect();
			} else {
				setBluetoothErrorMessageDialog({props: {}});
			}
		} catch (e) {
			toastError('Web Bluetooth API error' + (e ? `: ${e}` : ''));
			// chrome://flags/#enable-experimental-web-platform-features
		}
	}

	async function markSolved() {
		// Cubes that track their own state are recalibrated too, so they agree with the app from now on
		if ((await connection.resetCubeState()) || smartCubePuzzle === '222') {
			applyCubeState(SOLVED_STATE, smartCubePuzzle ?? '333');
		} else {
			scrambleCompletedAt.current = null;
			setTimerParams({
				smartSolvedState: cubejs.current.asString(),
				smartCubeNeedsSolve: false,
				smartTurns: [],
				smartCanStart: false,
			});
			initVisualCube(SOLVED_STATE, puzzle.size);
		}
	}

	function disconnectBluetooth() {
		connection.forgetDevice();
		connection.disconnect();
	}

	function respondToMacAddressRequest(response: MacAddressResponse) {
		setMacAddressRequest(null);
		const resolve = macAddressResponseRef.current;
		macAddressResponseRef.current = null;
		resolve?.(response);
	}

	function toggleManageSmartCubes() {
		setManageSmartCubesDialog({props: {}, title: 'Manage smart cubes'});
	}

	const dropdown = (
		<ActionMenu
			triggerProps={{
				variant: 'ghost',
			}}
			icon={<DotsThree />}
			options={[
				{
					text: 'Mark as solved',
					hidden: !smartCubeConnected || smartCubeOnly,
					disabled: !!timeStartedAt,
					onClick: markSolved,
				},
				{
					text: 'Reset orientation',
					hidden: !smartCubeConnected || !hasGyro,
					onClick: () => cube.current?.resetOrientation(),
				},
				{
					text: 'Disconnect',
					hidden: !smartCubeConnected,
					disabled: !!timeStartedAt,
					onClick: disconnectBluetooth,
				},
				{
					text: 'Manage smart cubes',
					disabled: !!timeStartedAt,
					onClick: toggleManageSmartCubes,
				},
				{
					text: 'Troubleshoot',
					link: '/guides/bluetooth-troubleshooting',
					newTab: true,
				},
			]}
		/>
	);

	return (
		<>
			<SmartCubePanel
				canvasRef={canvasRef}
				menu={dropdown}
				onConnect={connectBluetooth}
				reconnecting={reconnecting}
			/>
			<Dialog
				open={bluetoothErrorMessageDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setBluetoothErrorMessageDialog(null);
					}
				}}
			>
				{bluetoothErrorMessageDialog && (
					<DialogContent>
						<BluetoothErrorMessage {...bluetoothErrorMessageDialog.props} />
					</DialogContent>
				)}
			</Dialog>
			<Dialog
				open={manageSmartCubesDialog !== null}
				onOpenChange={(open) => {
					if (!open) {
						setManageSmartCubesDialog(null);
					}
				}}
			>
				{manageSmartCubesDialog && (
					<DialogContent>
						<DialogHeader title={manageSmartCubesDialog.title} />
						<ManageSmartCubes {...manageSmartCubesDialog.props} />
					</DialogContent>
				)}
			</Dialog>
			<Dialog
				open={macAddressRequest !== null}
				onOpenChange={(open) => {
					if (!open) {
						respondToMacAddressRequest({action: 'cancel'});
					}
				}}
			>
				{macAddressRequest && (
					<DialogContent>
						<MacAddressPrompt
							reason={macAddressRequest}
							onRespond={respondToMacAddressRequest}
						/>
					</DialogContent>
				)}
			</Dialog>
			<Dialog open={pendingDevice !== null} onOpenChange={() => {}}>
				<DialogContent hideCloseButton closeOnEscape={false}>
					<DialogHeader
						title="Confirm that cube is solved"
						description="Please confirm that your smart cube is solved before proceeding."
					/>
					<SolveCheck
						onComplete={() => {
							setPendingDevice(null);
							const resolve = confirmationRef.current;
							confirmationRef.current = null;
							resolve?.(true);
						}}
					/>
				</DialogContent>
			</Dialog>
		</>
	);
}
