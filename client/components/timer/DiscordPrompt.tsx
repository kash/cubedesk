import {fetchSolveCount} from '@/db/solves/query';
import {RootState} from '@/reducers/reducers';
import {api} from '@/util/api';
import {cn} from '@/util/cn';
import {useGeneral} from '@/util/hooks/useGeneral';
import {useSettings} from '@/util/hooks/useSettings';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {resourceUri} from '@/util/storage';
import {toastError} from '@/util/toast';
import {X} from 'phosphor-react';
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
			<div
				inert={!open}
				className={cn(
					'border-tmo-module/15 text-text flex items-center rounded-full border bg-[color-mix(in_srgb,rgb(var(--module-color)),rgb(var(--text-color))_14%)] pr-1.5 shadow-lg transition-[translate,opacity] duration-500 ease-out motion-reduce:translate-y-0',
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
					className="focus-visible:ring-text/40 flex items-center gap-2.5 rounded-full py-2.5 pr-2 pl-4 text-sm font-medium whitespace-nowrap underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
				>
					<img
						src={resourceUri('/images/logos/discord_logo.svg')}
						alt=""
						className="w-5 shrink-0"
					/>
					Join 2,500+ cubers on Discord!
				</a>
				<button
					type="button"
					aria-label="Dismiss Discord invite"
					onClick={() => dismiss.mutate()}
					className="text-text/50 hover:bg-tmo-module/10 hover:text-text focus-visible:ring-text/40 flex size-8 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
				>
					<X className="size-3.5" aria-hidden="true" />
				</button>
			</div>
		</div>
	);
}
