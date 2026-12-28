import AuthDialog from '@/components/login/AuthDialog';
import {Button} from '@/components/ui/button';
import {setSetting} from '@/db/settings/update';
import {fetchDemoSolveCount} from '@/db/solves/query';
import {Solve} from '@/types/solve';
import {useMe} from '@/util/hooks/useMe';
import {useSettings} from '@/util/hooks/useSettings';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {CloudArrowUp, X} from 'phosphor-react';
import React from 'react';

const SOLVES_BEFORE_PROMPT = 5;

export default function SignupPrompt({solvesFilter}: {solvesFilter: Partial<Solve>}) {
	const me = useMe();
	const hideSetting = solvesFilter.from_timer
		? 'hide_timer_signup_prompt'
		: 'hide_trainer_signup_prompt';
	const dismissed = useSettings(hideSetting);
	useSolveDb();

	if (me || dismissed || fetchDemoSolveCount(solvesFilter) < SOLVES_BEFORE_PROMPT) {
		return null;
	}

	return (
		<div className="flex justify-center">
			<div className="bg-module border-tmo-module/15 animate-in fade-in slide-in-from-bottom-2 flex items-center rounded-full border pr-1 shadow-sm duration-300 motion-reduce:animate-none">
				<AuthDialog view="signup">
					<Button variant="ghost" className="rounded-full pr-2">
						<CloudArrowUp weight="bold" aria-hidden="true" />
						Sign up to save your solves
					</Button>
				</AuthDialog>
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label="Dismiss signup prompt"
					className="text-text/60 hover:text-text rounded-full"
					onClick={() => setSetting(hideSetting, true)}
				>
					<X className="size-3.5" aria-hidden="true" />
				</Button>
			</div>
		</div>
	);
}
