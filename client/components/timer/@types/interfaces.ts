import type {TemporarySolves} from '@/components/modules/solve-source';
import type {useTimerPictureInPicture} from '@/components/timer/TimerPictureInPicture';
import type {SmartTurnTiming} from '@/util/smart-cube/clock';
import {TimerModuleDropdownOptions, TimerModuleType} from '@/components/timer/@types/enums';
import {ITimerContext} from '@/components/timer/Timer';
import {TimerLayoutPosition} from '@/db/settings/query';
import {ClientMatch} from '@/types/match';
import {Solve} from '@/types/solve';
import {SmartPuzzle} from '@/util/smart-cube/puzzle';
import {ComponentType, ReactComponentElement, ReactNode} from 'react';

interface TimerHeaderOptions {
	hide?: boolean; // Hides the whole header
	hideFocus?: boolean;
	hideInspection?: boolean;
	hideManualEntry?: boolean;
	hideNewSession?: boolean;
	hideEventType?: boolean;
	hideTimerType?: boolean;
	hideSessionSelector?: boolean;
	exitButton?: ReactNode;
	customHeadersLeft?: ReactNode;
	customHeadersRight?: ReactNode;
}

export interface FooterModuleData {
	module: ReactNode;
	actions?: ReactNode;
}

export interface TimerCustomModuleOptions {
	customBody?: (context: ITimerContext) => FooterModuleData;
	moduleType?: TimerModuleType;
	dropdownOptions?: TimerModuleDropdownOptions[];
	skipSaveOnChange?: boolean;
	hideAllOptions?: boolean;
	additionalDropdownTypes?: Partial<Record<TimerModuleType, FooterModuleData>>;
}

export interface PairingControls {
	connected: boolean;
	connecting: boolean;
	onConnect: () => Promise<void>;
}

export type DeviceSetup =
	| {input: 'stackmat'; slot: HTMLDivElement}
	| {input: 'smart' | 'smarttimer'; renderControls: (controls: PairingControls) => ReactNode};

export interface TimerProps {
	pictureInPicture?: ReturnType<typeof useTimerPictureInPicture>;
	customLayout?: ComponentType<{children: ReactNode}>;
	smartCubeOnly?: boolean;
	compact?: boolean;
	onSwipe?: (action: TimerSwipe, context: ITimerContext) => void;
	onWarmupTime?: (time: number) => void;
	onToggleIncognito?: () => void;
	incognito?: TemporarySolves & {
		addSolve: (solve: Solve) => void;
		setEventType: (eventType: string) => void;
	};
	discordPrompt?: boolean;
	deviceSetup?: DeviceSetup | null;
	demoMode?: boolean;
	disabled?: boolean; // Disables the timer from starting
	focusMode?: boolean;
	ignorePbEvents?: boolean;
	subTimerActions?: ReactComponentElement<any> | null;
	hideScramble?: boolean;
	hideScrambleActions?: boolean;
	hideTime?: boolean;
	inDialog?: boolean;
	eventType?: string;
	timerLayout?: TimerLayoutPosition;

	customScrambleFunc?: (context: ITimerContext) => string;
	headerOptions?: TimerHeaderOptions;
	timerCustomFooterModules?: TimerCustomModuleOptions[];
	mobileFooter?: {hidden: boolean; onToggle: () => void};

	scramble?: string;
	scrambleLocked?: boolean;
	onSolve?: ((solve: Solve, match?: ClientMatch) => void) | undefined;

	solvesFilter: Partial<Solve>;
	solvesSaveOverride?: Partial<Solve> | ((context: ITimerContext) => Partial<Solve>);

	children?: ReactComponentElement<any> | null;
}

export type TimerSwipe = 'plusTwo' | 'dnf' | 'clear' | 'delete' | 'previous' | 'next';

// Fields without `?` are initialized with defaults in reducers/timer.ts and
// are therefore always present in the store.
export interface TimerStore {
	timeStartedAt: Date | null;
	finalTime?: number;
	solving: boolean;
	sessionSolveCount: number;
	spaceTimerStarted: number;
	timerDisabled?: boolean; // Silently disables the timer, unlike "disabled". Used for something like chat
	inspectionTimer: number;
	startEnabled: boolean;
	manualTime: string;
	notification: ReactComponentElement<any> | null;
	editScramble: boolean;
	manualEntryErr: string | null;
	inInspection: boolean;
	heightSmall: boolean;
	dnfTime: boolean;
	addTwoToSolve: boolean;
	stackMatInit: boolean;
	canStart: boolean;
	smartCubeConnected: boolean;
	smartCubeConnecting: boolean;
	smartCubeBatteryLevel?: number;
	smartCanStart: boolean;
	smartTurns: {turn: string; completedAt: Date; timing?: SmartTurnTiming}[];
	smartDeviceId: string;
	/** Puzzle of the connected smart cube */
	smartCubePuzzle: SmartPuzzle | null;
	smartCurrentState: string;
	smartSolvedState: string;
	/** Cube connected in an unsolved state, so the scramble is hidden until it's solved */
	smartCubeNeedsSolve: boolean;
	previousScramble?: string;
	retryScramble?: {eventType: string; scramble: string};
	// Also exist on TimerProps (props override the store in ITimerContext),
	// so they stay optional to keep the two interfaces compatible
	scramble?: string;
	disabled?: boolean;
	scrambleLocked?: boolean;
}
