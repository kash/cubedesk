import CopyText from '@/components/common/CopyText';
import {getMatchPath, getMatchUrl} from '@/components/play/helpers/links';
import {Button} from '@/components/ui/button';
import {Match} from '@/types/match';
import {getEventTypeName} from '@/util/cubes/util';
import {ArrowRight, Eye, EyeSlash} from 'phosphor-react';
import React, {useState} from 'react';

interface Props {
	match: Pick<Match, 'link_code' | 'spectate_code'>;
	event: string;
	target: number;
	players: number;
}

export default function CustomMatch({match, event, target, players}: Props) {
	const [revealed, setRevealed] = useState(false);
	const link = getMatchUrl(match.link_code);

	return (
		<div className="flex flex-col gap-4">
			<div className="bg-tmo-module/5 flex flex-col gap-3 rounded-xl p-4">
				<div role="status" className="text-sm font-medium">
					{getEventTypeName(event)} · First to {target} · {players} players
				</div>
				<div className="flex items-center gap-2">
					<span className="text-text/70 min-w-0 flex-1 font-mono text-sm break-all">
						{revealed ? link : getMatchUrl('••••••••••')}
					</span>
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={revealed ? 'Hide player link' : 'Show player link'}
						onClick={() => setRevealed(!revealed)}
					>
						{revealed ? <EyeSlash /> : <Eye />}
					</Button>
				</div>
			</div>
			{players === 2 && (
				<p className="text-text/70 text-sm">
					Your friend can open the player link as a guest. Join the match to start racing
					together.
				</p>
			)}
			<div className="grid gap-2">
				<CopyText text={link} buttonProps={{children: 'Copy player link', size: 'lg'}} />
				{match.spectate_code && (
					<CopyText
						text={getMatchUrl(match.spectate_code)}
						buttonProps={{children: 'Copy spectator link', size: 'lg'}}
					/>
				)}
			</div>
			<Button className="h-12 rounded-lg text-base" asChild>
				<a href={getMatchPath(match.link_code)}>
					Join match <ArrowRight weight="bold" />
				</a>
			</Button>
		</div>
	);
}
