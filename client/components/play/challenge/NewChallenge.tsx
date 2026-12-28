import {copyText} from '@/components/common/CopyText';
import EventTabs from '@/components/play/challenge/EventTabs';
import {getChallengeLink} from '@/components/play/helpers/links';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {ToggleGroup, ToggleGroupItem} from '@/components/ui/toggle-group';
import {CHALLENGE_TARGETS, DEFAULT_CHALLENGE_TARGET} from '@/shared/match/challenge';
import {api} from '@/util/api';
import {toastError, toastSuccess} from '@/util/toast';
import {LinkSimple, Users} from 'phosphor-react';
import React, {useId, useState} from 'react';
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
	const panelId = useId();
	const [event, setEvent] = useState('333');
	const [target, setTarget] =
		useState<(typeof CHALLENGE_TARGETS)[number]>(DEFAULT_CHALLENGE_TARGET);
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
		<section className="border-tmo-module/10 bg-tmo-module/[0.025] @container rounded-2xl border p-5 max-[360px]:px-3 sm:p-7">
			<div className="flex flex-wrap items-center gap-3">
				<span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
					<Users weight="fill" size={22} />
				</span>
				<h2 className="m-0 font-sans text-xl font-medium tracking-tight">
					Challenge a friend
				</h2>
				<Badge variant="outline" size="sm">
					Unranked
				</Badge>
			</div>
			<p className="text-text/60 mt-3 text-base leading-relaxed">
				Race the same scrambles together or take turns. Your friend can join as a guest.
			</p>
			<div className="mt-5 grid items-center gap-4 @3xl:flex @3xl:gap-6">
				<EventTabs
					value={event}
					onChange={setEvent}
					panelId={panelId}
					disabled={create.isPending}
				/>
				<div
					role="tabpanel"
					id={panelId}
					aria-labelledby={`${panelId}-${event}`}
					className="grid flex-1 items-center gap-4 @lg:flex @lg:justify-between"
				>
					<div className="flex items-center gap-3 text-sm font-medium whitespace-nowrap">
						First to
						<ToggleGroup
							type="single"
							aria-label="First to"
							className="border-tmo-module/15 bg-module h-10 w-full rounded-md border p-1 @lg:w-fit"
							value={String(target)}
							onValueChange={(value) => {
								const next = CHALLENGE_TARGETS.find(
									(count) => String(count) === value,
								);
								if (next) setTarget(next);
							}}
							disabled={create.isPending}
						>
							{CHALLENGE_TARGETS.map((count) => (
								<ToggleGroupItem
									key={count}
									value={String(count)}
									aria-label={`First to ${count}`}
									className="data-[state=on]:bg-primary/15 data-[state=on]:text-primary h-8 flex-1 tabular-nums"
								>
									{count}
								</ToggleGroupItem>
							))}
						</ToggleGroup>
					</div>
					<Button size="lg" onClick={invite} disabled={create.isPending}>
						<LinkSimple weight="bold" />
						{create.isPending ? 'Creating link…' : 'Copy challenge link'}
					</Button>
				</div>
			</div>
		</section>
	);
}
