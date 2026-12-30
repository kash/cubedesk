import AuthDialog from '@/components/login/AuthDialog';
import ChallengeOptions, {ChallengeTarget} from '@/components/play/challenge/ChallengeOptions';
import {PLAY_PATH} from '@/components/play/helpers/links';
import {Button} from '@/components/ui/button';
import {DEFAULT_CHALLENGE_TARGET} from '@/shared/match/challenge';
import {ArrowRight, Lightning, LinkSimple, Sword} from 'phosphor-react';
import React, {useState} from 'react';

export default function PlayLanding() {
	const [event, setEvent] = useState('333');
	const [target, setTarget] = useState<ChallengeTarget>(DEFAULT_CHALLENGE_TARGET);
	const returnTo = `${PLAY_PATH}?custom=${event}&target=${target}`;

	return (
		<main className="mx-auto grid w-full max-w-md items-center gap-8 py-6 md:min-h-[70vh] md:max-w-4xl md:grid-cols-2 md:content-center md:gap-12 lg:gap-20">
			<div>
				<div className="text-primary mb-4 flex items-center gap-2 font-mono text-xs font-medium tracking-widest uppercase">
					<Sword weight="fill" className="size-5" /> Live 1v1
				</div>
				<h1 className="text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
					Race a friend
				</h1>
				<p className="text-text/75 mt-4 text-lg leading-relaxed">
					You both get the same scramble. The faster solve wins the round. First to{' '}
					{target} wins the match.
				</p>
				<p className="text-text/70 mt-4 leading-relaxed">
					Send your friend a link and they can join as a guest. Private matches are
					unranked, so neither player’s rating changes.
				</p>
			</div>
			<section className="bg-module border-tmo-module/15 flex min-w-0 flex-col gap-5 rounded-2xl border p-5 sm:p-7">
				<h2 className="text-lg font-semibold tracking-tight">Set up your match</h2>
				<ChallengeOptions
					event={event}
					target={target}
					onEventChange={setEvent}
					onTargetChange={setTarget}
					disabled={false}
				/>
				<div>
					<AuthDialog view="signup" returnTo={returnTo}>
						<Button className="h-12 w-full rounded-lg text-base">
							<LinkSimple weight="bold" /> Create 1v1 link
						</Button>
					</AuthDialog>
					<p className="text-text/60 mt-3 text-center text-xs">
						Only the host needs a free account.
					</p>
				</div>
			</section>
			<div className="border-tmo-module/15 flex flex-wrap items-center justify-between gap-3 border-t pt-5 md:col-span-2">
				<div className="flex items-center gap-3">
					<Lightning weight="fill" className="size-5 shrink-0 text-amber-500" />
					<p className="text-text/70 m-0 text-sm">
						Ranked 1v1 pairs you with another 3×3 solver and tracks your Elo.
					</p>
				</div>
				<AuthDialog returnTo={PLAY_PATH}>
					<Button variant="ghost" size="sm">
						Log in to play ranked <ArrowRight />
					</Button>
				</AuthDialog>
			</div>
		</main>
	);
}
