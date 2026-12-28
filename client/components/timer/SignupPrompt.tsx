import AuthDialog from '@/components/login/AuthDialog';
import {Button} from '@/components/ui/button';
import {fetchSolveCount} from '@/db/solves/query';
import {useMe} from '@/util/hooks/useMe';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import {CloudArrowUp} from 'phosphor-react';
import React from 'react';

const SOLVES_BEFORE_PROMPT = 5;

export default function SignupPrompt() {
	const me = useMe();
	useSolveDb();

	if (me || fetchSolveCount({demo_mode: true}) < SOLVES_BEFORE_PROMPT) {
		return null;
	}

	return (
		<div className="flex justify-center">
			<AuthDialog view="signup">
				<Button
					variant="secondary"
					className="animate-in fade-in slide-in-from-bottom-2 rounded-full shadow-sm duration-300 motion-reduce:animate-none"
				>
					<CloudArrowUp weight="bold" aria-hidden="true" />
					Sign up to save your solves
				</Button>
			</AuthDialog>
		</div>
	);
}
