import CopyText from '@/components/common/CopyText';
import Loading from '@/components/common/Loading';
import {getGameLink, getMatchUrl} from '@/components/play/helpers/links';
import {useMatchPopupContext} from '@/components/play/match/match-popup/MatchPopup';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Match} from '@/types/match';
import {getEventTypeInfoById} from '@/util/cubes/util';
import {toastError} from '@/util/toast';
import {trpc} from '@/util/trpc';
import {ArrowRight, Eye} from 'phosphor-react';
import React, {useEffect, useState} from 'react';

export default function CustomMatch() {
	const {minPlayers, maxPlayers, eventType, matchType} = useMatchPopupContext();

	const [showChallengeLink, setShowChallengeLink] = useState(false);
	const [match, setMatch] = useState<Pick<Match, 'link_code' | 'spectate_code'> | null>(null);

	useEffect(() => {
		trpc.match.createWithNewSession
			.mutate({
				min_players: minPlayers,
				max_players: maxPlayers,
				event_type: eventType,
				match_type: matchType,
			})
			.then(setMatch)
			.catch(toastError);
	}, [minPlayers, maxPlayers, eventType, matchType]);

	let body;
	if (match) {
		const matchLink = getMatchUrl(matchType, match.link_code);
		const displayedLink = showChallengeLink ? matchLink : getMatchUrl(matchType, '●●●●●●●');
		const ct = getEventTypeInfoById(eventType);

		body = (
			<div className="flex w-full flex-col items-start">
				<div className="mx-auto mt-10 mb-[60px] flex flex-col items-center">
					<div className="mb-[5px] flex w-full flex-row flex-wrap gap-1">
						<Badge>{ct?.name ?? eventType}</Badge>
						<Badge>{`${minPlayers} Players`}</Badge>
					</div>
					<div className="bg-button mb-[5px] box-border rounded-[5px] px-[13px] py-[9px]">
						<p className="text-tmo-button m-0 flex flex-row items-center text-base font-semibold">
							{displayedLink}
						</p>
					</div>
					<div className="flex w-full items-start justify-between">
						<Button
							variant={showChallengeLink ? 'default' : 'secondary'}
							onClick={() => setShowChallengeLink(!showChallengeLink)}
							aria-pressed={showChallengeLink}
						>
							{'Show Link'}
							<Eye weight="bold" />
						</Button>
						<CopyText
							buttonProps={{
								children: 'Copy Link',
								variant: 'default',
							}}
							text={matchLink}
						/>
					</div>
				</div>
				<div className="flex w-full flex-row items-end justify-between">
					{match.spectate_code && (
						<CopyText
							buttonProps={{
								children: 'Copy Spectate Link',
								size: 'lg',
								variant: 'secondary',
							}}
							text={getMatchUrl(matchType, match.spectate_code)}
						/>
					)}
					<Button variant="default" size="lg" asChild>
						<a href={getGameLink(matchType, match.link_code)}>
							{'Join Match'}
							<ArrowRight />
						</a>
					</Button>
				</div>
			</div>
		);
	} else {
		body = (
			<div className="flex w-full flex-col items-start">
				<Loading />
			</div>
		);
	}

	return <div className="flex w-full flex-col items-start">{body}</div>;
}
