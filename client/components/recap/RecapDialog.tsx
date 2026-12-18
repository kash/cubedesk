import RecapShare from '@/components/recap/RecapShare';
import RecapStory from '@/components/recap/RecapStory';
import {Dialog, DialogContent, DialogDescription, DialogTitle} from '@/components/ui/dialog';
import {getRecap} from '@/db/solves/stats/recap';
import {api} from '@/util/api';
import {useMe} from '@/util/hooks/useMe';
import {useSolveDb} from '@/util/hooks/useSolveDb';
import React, {useEffect, useMemo, useRef, useState} from 'react';

interface Props {
	years: number[];
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export default function RecapDialog({years, open, onOpenChange}: Props) {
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
				<OwnRecap years={years} onClose={() => onOpenChange(false)} />
			</DialogContent>
		</Dialog>
	);
}

function OwnRecap({years, onClose}: {years: number[]; onClose: () => void}) {
	const me = useMe();
	const solveUpdate = useSolveDb();
	const utils = api.useUtils();
	const [year, setYear] = useState(years[0]);
	const [sharing, setSharing] = useState(false);
	const refreshed = useRef<number | null>(null);

	// eslint-disable-next-line react-hooks/exhaustive-deps
	const recap = useMemo(() => getRecap(year), [year, solveUpdate]);
	const matches = api.stats.recap.useQuery({from: recap.start, to: recap.end}, {enabled: !!me});
	const code = api.recap.getShare.useQuery({year}, {enabled: !!me});
	const share = api.recap.share.useMutation({
		onSuccess: (data, input) => utils.recap.getShare.setData({year: input.recap.year}, data),
	});
	const unshare = api.recap.unshare.useMutation({
		onSuccess: (_, input) => utils.recap.getShare.setData({year: input.year}, null),
	});
	const refresh = share.mutate;

	useEffect(() => {
		if (code.data && refreshed.current !== year) {
			refreshed.current = year;
			refresh({recap});
		}
	}, [code.data, year, recap, refresh]);

	return (
		<RecapStory
			recap={recap}
			matches={matches.data}
			years={years}
			paused={sharing}
			onYearChange={setYear}
			onClose={onClose}
			onShare={me ? () => setSharing(true) : undefined}
		>
			{sharing && (
				<RecapShare
					year={year}
					code={code.data ?? null}
					busy={share.isPending || unshare.isPending}
					failed={share.isError || unshare.isError}
					onCreate={() => {
						refreshed.current = year;
						share.mutate({recap});
					}}
					onRemove={() => unshare.mutate({year})}
					onClose={() => setSharing(false)}
				/>
			)}
		</RecapStory>
	);
}
