import AuthDialog from '@/components/login/AuthDialog';
import TimerPill, {timerPillActionClass} from '@/components/timer/TimerPill';
import {setSetting} from '@/db/settings/update';
import {fetchDemoSolveCount} from '@/db/solves/query';
import {Solve} from '@/types/solve';
import {useMe} from '@/util/hooks/useMe';
import {useOnline} from '@/util/hooks/useOnline';
import {useSettings} from '@/util/hooks/useSettings';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {CloudArrowUp} from 'phosphor-react';
import React from 'react';

const SOLVES_BEFORE_PROMPT = 5;

export default function SignupPrompt({solvesFilter}: {solvesFilter: Partial<Solve>}) {
	const me = useMe();
	const online = useOnline();
	const hideSetting = solvesFilter.from_timer
		? 'hide_timer_signup_prompt'
		: 'hide_trainer_signup_prompt';
	const dismissed = useSettings(hideSetting);
	useSolveDb();

	if (!online || me || dismissed || fetchDemoSolveCount(solvesFilter) < SOLVES_BEFORE_PROMPT) {
		return null;
	}

	return (
		<TimerPill
			className="animate-in fade-in slide-in-from-bottom-2 mx-auto duration-300 motion-reduce:animate-none"
			dismiss={{label: 'Dismiss signup prompt', onClick: () => setSetting(hideSetting, true)}}
		>
			<AuthDialog view="signup">
				<button type="button" className={timerPillActionClass}>
					<CloudArrowUp weight="bold" className="size-4 shrink-0" aria-hidden="true" />
					Sign up to save your solves
				</button>
			</AuthDialog>
		</TimerPill>
	);
}
