import CopyText from '@/components/common/CopyText';
import {setTimerParam, setTimerParams} from '@/components/timer/helpers/params';
import {
	cancelScrambleReset,
	prepareScramble,
	resetScramble,
} from '@/components/timer/helpers/scramble';
import {smartCubeMismatched, smartCubeSelected} from '@/components/timer/helpers/util';
import SmartScramble from '@/components/timer/time-display/timer-scramble/SmartScramble';
import {useTimerContext} from '@/components/timer/Timer';
import {Button} from '@/components/ui/button';
import {MOBILE_SCRAMBLE_FONT_SIZE_MULTIPLIER} from '@/db/settings/update';
import {setEventType, setSetting} from '@/db/settings/update';
import {cn} from '@/util/cn';
import {getEventTypeInfoById, getEventTypeName} from '@/util/cubes/util';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useSettings} from '@/util/hooks/useSettings';
import {clsx} from 'clsx';
import {ArrowClockwise, Lock, PencilSimple} from 'phosphor-react';
import React, {ReactNode, useEffect, useRef} from 'react';

export default function TimerScramble() {
	const context = useTimerContext();

	const scrambleInput = useRef<HTMLTextAreaElement | null>(null);
	const mobileMode = useGeneral('mobile_mode');
	const savedSessionId = useSettings('session_id');
	const sessionId = context.demoMode ? 'demo' : savedSessionId;
	const selection = useRef<{
		eventType?: string;
		sessionId: typeof sessionId;
		incognito: boolean;
		empty: boolean;
	} | null>(null);
	const eventType = context.eventType;
	let timerScrambleSize = useSettings('timer_scramble_size');

	const focusMode = context.focusMode;
	if (mobileMode) {
		timerScrambleSize *= MOBILE_SCRAMBLE_FONT_SIZE_MULTIPLIER;
	}

	const {
		editScramble,
		scrambleLocked,
		hideScramble,
		hideScrambleActions,
		timeStartedAt,
		smartCubeNeedsSolve,
		smartCubePuzzle,
	} = context;
	let scramble = context.scramble;
	const lockedScramble = useSettings('locked_scramble');

	useEffect(() => {
		const previous = selection.current;
		const incognito = !!context.incognito;
		const changed =
			!previous ||
			previous.eventType !== eventType ||
			previous.sessionId !== sessionId ||
			(previous.incognito && !incognito);
		const empty = !context.scramble && !editScramble && !timeStartedAt && !scrambleLocked;
		if (
			context.retryScramble &&
			!context.customScrambleFunc &&
			!context.inDialog &&
			context.retryScramble.eventType === eventType
		) {
			selection.current = {eventType, sessionId, incognito, empty: false};
			cancelScrambleReset();
			setTimerParams({
				scramble: context.retryScramble.scramble,
				retryScramble: undefined,
				previousScramble: undefined,
				editScramble: false,
				finalTime: -1,
			});
			return;
		}
		if (!changed && previous.empty === empty && previous.incognito === incognito) return;
		selection.current = {eventType, sessionId, incognito, empty};
		if (!changed && !empty) return;

		if (context.customScrambleFunc) {
			resetScramble(context);
		} else if (lockedScramble && !incognito && !timeStartedAt) {
			cancelScrambleReset();
			setTimerParams({
				scramble: lockedScramble,
				scrambleLocked: true,
				previousScramble: undefined,
			});
		} else if (!previous && context.demoMode && context.scramble && eventType === '333') {
			prepareScramble(getEventTypeInfoById(eventType)?.scramble ?? eventType);
		} else {
			resetScramble(context, changed ? 'reset' : 'recover');
		}
	}, [
		context,
		eventType,
		sessionId,
		editScramble,
		timeStartedAt,
		lockedScramble,
		scrambleLocked,
	]);

	useEffect(
		() => () => {
			selection.current = null;
			cancelScrambleReset();
		},
		[],
	);

	function toggleScrambleLock() {
		cancelScrambleReset();
		if (editScramble) {
			setTimerParam('editScramble', false);
		}
		setTimerParam('scrambleLocked', !scrambleLocked);

		const lockedScramble = scrambleLocked ? null : (scramble ?? null);

		if (!context.incognito) setSetting('locked_scramble', lockedScramble);
	}

	function toggleEditScramble() {
		cancelScrambleReset();
		setTimerParam('editScramble', !editScramble);

		setTimeout(() => {
			if (editScramble && scrambleInput.current) {
				scrambleInput.current.focus();
			}
		});
	}

	function handleScrambleChange(e) {
		cancelScrambleReset();
		e.preventDefault();
		setTimerParams({scramble: e.target.value, previousScramble: undefined});
	}

	const isSmart = smartCubeSelected(context);

	if (hideScramble) {
		scramble = '';
	}

	const scrambleFieldClasses =
		'box-border w-full min-w-0 rounded-[7px] border-2 border-transparent bg-transparent p-[7px] text-center [font-family:inherit] [font-size:inherit] [line-height:inherit]';
	let scrambleBody: ReactNode = (
		<div className="relative m-auto w-[calc(100%_-_20px)] min-w-[100px] [font:inherit]">
			{/* Match the textarea's wrapping and box model before JavaScript runs. */}
			<div
				aria-hidden="true"
				className={`${scrambleFieldClasses} invisible [overflow-wrap:break-word] whitespace-pre-wrap`}
			>
				{scramble || (hideScramble ? '' : 'scramble')}
			</div>
			<textarea
				onChange={handleScrambleChange}
				value={scramble}
				disabled={!editScramble}
				rows={1}
				aria-label="Scramble"
				placeholder={hideScramble ? '' : 'scramble'}
				ref={scrambleInput}
				className={clsx(
					scrambleFieldClasses,
					'absolute inset-0 h-full resize-none overflow-hidden ![color:inherit] opacity-100 transition-colors duration-100 ease-in-out [-webkit-text-fill-color:rgb(var(--text-color))] [text-shadow:0_1px_7px_rgba(0,0,0,0.2)]',
					editScramble && '!border-text/20 !z-[100]',
				)}
			/>
		</div>
	);

	// Is smart cube
	if (isSmart && !timeStartedAt && smartCubePuzzle && smartCubeMismatched(context)) {
		const puzzleName = getEventTypeName(smartCubePuzzle);
		scrambleBody = (
			<span className="text-text/60 [font-family:inherit] [line-height:inherit]">
				Your smart cube is a {puzzleName}.{' '}
				<Button
					variant="link"
					className="h-auto p-0 [font-size:inherit]"
					onClick={() =>
						(context.incognito?.setEventType ?? setEventType)(smartCubePuzzle)
					}
				>
					Switch to {puzzleName}
				</Button>
			</span>
		);
	} else if (isSmart && !timeStartedAt && smartCubeNeedsSolve) {
		scrambleBody = (
			<span className="text-text/60 [font-family:inherit] [line-height:inherit]">
				Solve cube to show scramble
			</span>
		);
	} else if (isSmart && !timeStartedAt && scramble) {
		scrambleBody = (
			<div className="flex w-[calc(100%_-_20px)] flex-wrap justify-center gap-x-[0.8rem] p-[9px] text-center">
				<SmartScramble />
			</div>
		);
	}

	return (
		<div
			className={clsx(
				'relative flex w-full flex-col items-center transition-opacity duration-100 ease-in-out',
				timeStartedAt && (focusMode || mobileMode) && 'hidden',
				timeStartedAt && 'pointer-events-none opacity-10',
			)}
		>
			<div
				className={clsx(
					"!text-text mb-[5px] flex w-full max-w-[1200px] flex-row items-center justify-center font-['Roboto_Mono',monospace]",
				)}
				style={{
					fontSize: timerScrambleSize + 'px',
					lineHeight: timerScrambleSize * (mobileMode ? 1.8 : 1.6) + 'px',
				}}
			>
				{scrambleBody}
			</div>
			<div
				className={cn('mt-[5px] flex flex-row gap-2.5', {
					'!hidden': focusMode || hideScrambleActions,
				})}
			>
				<Button
					variant={!isSmart && editScramble ? 'default' : 'ghost'}
					onClick={toggleEditScramble}
					title="Edit scramble"
					disabled={isSmart || scrambleLocked}
					size="icon"
					aria-label="Edit scramble"
					aria-pressed={!isSmart && editScramble}
				>
					<PencilSimple weight="bold" />
				</Button>
				<Button
					variant={scrambleLocked ? 'default' : 'ghost'}
					onClick={toggleScrambleLock}
					title="Lock scramble"
					size="icon"
					aria-label="Lock scramble"
					aria-pressed={scrambleLocked}
				>
					<Lock weight="bold" />
				</Button>
				<CopyText
					text={scramble ?? ''}
					buttonProps={{
						variant: 'ghost',
					}}
				/>
				<Button
					variant="ghost"
					disabled={scrambleLocked}
					onClick={() => resetScramble(context, 'skip')}
					title="Reset scramble"
					size="icon"
					aria-label="Reset scramble"
				>
					<ArrowClockwise weight="bold" />
				</Button>
			</div>
		</div>
	);
}
