import TimerPill, {timerPillActionClass} from '@/components/timer/TimerPill';
import {fetchSolveCount} from '@/db/solves/query';
import {RootState} from '@/reducers/reducers';
import {api} from '@/util/api';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useSettings} from '@/util/hooks/useSettings';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {resourceUri} from '@/util/storage';
import {toastError} from '@/util/toast';
import React, {useEffect, useState} from 'react';
import {useSelector} from 'react-redux';

const SOLVES_BEFORE_PROMPT = 100;
const RISE_DELAY_MS = 1200;

function hasEnoughSolves() {
	return fetchSolveCount({from_timer: true, bulk: false}) >= SOLVES_BEFORE_PROMPT;
}

export default function DiscordPrompt() {
	const solveDbRevision = useSolveDb();
	const [reached, setReached] = useState(hasEnoughSolves);
	const [risen, setRisen] = useState(false);

	const timing = useSelector(
		(state: RootState) =>
			!!state.timer.timeStartedAt ||
			!!state.timer.inInspection ||
			!!state.timer.spaceTimerStarted,
	);
	const mobileMode = useGeneral('mobile_mode');
	const focusMode = useSettings('focus_mode');
	const manualEntry = useSettings('manual_entry');

	const utils = api.useUtils();
	const prompt = api.user.discordPrompt.useQuery(undefined, {enabled: reached});
	const dismiss = api.user.dismissDiscordPrompt.useMutation({
		onMutate: () => utils.user.discordPrompt.setData(undefined, {visible: false}),
		onError: (error) => {
			utils.user.discordPrompt.setData(undefined, {visible: true});
			toastError(error.message);
		},
	});

	const visible = reached && !!prompt.data?.visible;
	const blocked = timing || focusMode || (mobileMode && manualEntry);
	const open = visible && risen && !blocked;

	useEffect(() => {
		if (!reached && hasEnoughSolves()) {
			setReached(true);
		}
	}, [reached, solveDbRevision]);

	useEffect(() => {
		if (!visible || risen || blocked) {
			return;
		}

		const timeout = setTimeout(() => setRisen(true), RISE_DELAY_MS);
		return () => clearTimeout(timeout);
	}, [visible, risen, blocked]);

	if (!visible && !risen) {
		return null;
	}

	return (
		<div className="pointer-events-none flex justify-center overflow-hidden pt-4 pb-4">
			<TimerPill
				inert={!open}
				dismiss={{label: 'Dismiss Discord invite', onClick: () => dismiss.mutate()}}
				className={cn(
					'transition-[translate,opacity] duration-500 ease-out motion-reduce:translate-y-0',
					{
						'pointer-events-auto translate-y-0 opacity-100': open,
						'translate-y-[calc(100%+2rem)] opacity-0': !open,
					},
				)}
			>
				<a
					href="https://discord.gg/wdVbhDnsQV"
					target="_blank"
					rel="noreferrer"
					onClick={() => dismiss.mutate()}
					className={timerPillActionClass}
				>
					<img
						src={resourceUri('/images/logos/discord_logo.svg')}
						alt=""
						className="w-4 shrink-0"
					/>
					Join 2,500+ cubers on Discord!
				</a>
			</TimerPill>
		</div>
	);
}
