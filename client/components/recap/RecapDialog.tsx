import RecapShare from '@/components/recap/RecapShare';
import RecapStory from '@/components/recap/RecapStory';
import {Dialog, DialogContent, DialogDescription, DialogTitle} from '@/components/ui/dialog';
import {getRecap} from '@/db/solves/stats/recap';
import {api} from '@/util/api';
import {useMe} from '@/util/hooks/useMe';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import React, {useEffect, useMemo, useRef, useState} from 'react';

interface Props {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export default function RecapDialog({open, onOpenChange}: Props) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				fullSize
				noPadding
				hideCloseButton
				closeOnEscape
				className="recap-dialog border-0 bg-transparent shadow-none"
			>
				<DialogTitle className="sr-only">Your recap</DialogTitle>
				<DialogDescription className="sr-only">
					Your year in cubing, one highlight at a time. Use the arrow keys to move between
					highlights.
				</DialogDescription>
				<OwnRecap onClose={() => onOpenChange(false)} />
			</DialogContent>
		</Dialog>
	);
}

function OwnRecap({onClose}: {onClose: () => void}) {
	const me = useMe();
	const solveUpdate = useSolveDb();
	const utils = api.useUtils();
	const [sharing, setSharing] = useState(false);
	const refreshed = useRef(false);

	const recap = useMemo(getRecap, [solveUpdate]);
	const matches = api.stats.recap.useQuery({from: recap.start, to: recap.end}, {enabled: !!me});
	const community = api.recap.community.useQuery(
		{year: recap.year, solveCount: recap.solveCount, daysPracticed: recap.daysPracticed},
		{enabled: !!me},
	);
	const code = api.recap.getShare.useQuery({year: recap.year}, {enabled: !!me});
	const share = api.recap.share.useMutation({
		onSuccess: (data, input) => utils.recap.getShare.setData({year: input.recap.year}, data),
	});
	const refresh = share.mutate;

	useEffect(() => {
		if (code.data && !refreshed.current) {
			refreshed.current = true;
			refresh({recap});
		}
	}, [code.data, recap, refresh]);

	return (
		<RecapStory
			recap={recap}
			matches={matches.data}
			community={community.data}
			paused={sharing}
			onClose={onClose}
			onShare={me ? () => setSharing(true) : undefined}
		>
			{sharing && (
				<RecapShare
					year={recap.year}
					code={code.data ?? null}
					busy={share.isPending}
					failed={share.isError}
					onCreate={() => {
						refreshed.current = true;
						share.mutate({recap});
					}}
					onClose={() => setSharing(false)}
				/>
			)}
		</RecapStory>
	);
}
