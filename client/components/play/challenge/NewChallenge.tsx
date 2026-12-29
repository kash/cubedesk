import {copyText} from '@/components/common/CopyText';
import ChallengeOptions, {ChallengeTarget} from '@/components/play/challenge/ChallengeOptions';
import {getChallengeLink} from '@/components/play/helpers/links';
import MatchPopup from '@/components/play/match/match-popup/MatchPopup';
import {Button} from '@/components/ui/button';
import {DEFAULT_CHALLENGE_TARGET} from '@/shared/match/challenge';
import {api} from '@/util/api';
import {toastError, toastSuccess} from '@/util/toast';
import {LinkSimple, Users} from 'phosphor-react';
import React, {useState} from 'react';
import {useHistory} from 'react-router-dom';

async function copyInvite(url: Promise<string>) {
	if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
		try {
			const text = url.then((link) => new Blob([link], {type: 'text/plain'}));
			await navigator.clipboard.write([new ClipboardItem({'text/plain': text})]);
			return true;
		} catch {
			return copyText(await url);
		}
	}
	return copyText(await url);
}

export default function NewChallenge() {
	const history = useHistory();
	const [event, setEvent] = useState('333');
	const [target, setTarget] = useState<ChallengeTarget>(DEFAULT_CHALLENGE_TARGET);
	const create = api.challenge.create.useMutation();

	async function invite() {
		const path = create.mutateAsync({event, target}).then(({id}) => getChallengeLink(id));
		try {
			const copied = await copyInvite(path.then((value) => window.location.origin + value));
			history.push(await path);
			if (copied) toastSuccess('Challenge link copied');
		} catch (error) {
			toastError(error);
		}
	}

	return (
		<section className="flex flex-col gap-4">
			<div>
				<div className="flex items-center justify-between gap-2">
					<h2 className="m-0 flex items-center gap-2.5 text-lg font-semibold tracking-tight">
						<Users weight="fill" className="size-5 shrink-0 text-emerald-500" />
						Challenge a friend
					</h2>
					<MatchPopup event={event} target={target} disabled={create.isPending} />
				</div>
				<p className="text-text/60 mt-1 mb-0 text-sm">
					Race live or take turns. Guests can join.
				</p>
			</div>
			<ChallengeOptions
				event={event}
				target={target}
				onEventChange={setEvent}
				onTargetChange={setTarget}
				disabled={create.isPending}
			/>
			<Button
				variant="secondary"
				className="bg-tmo-module/[0.06] h-11 rounded-lg"
				onClick={invite}
				disabled={create.isPending}
			>
				<LinkSimple weight="bold" />
				{create.isPending ? 'Creating link…' : 'Copy challenge link'}
			</Button>
		</section>
	);
}
