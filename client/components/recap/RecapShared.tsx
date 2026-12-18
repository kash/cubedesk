import './recap-shared.css';
import type {SharedRecap} from '@/types/recap';
import Header from '@/components/layout/Header';
import {getSharedRecapKey} from '@/components/recap/recap-data';
import {Button} from '@/components/ui/button';
import {api} from '@/util/api';
import {useMe} from '@/util/hooks/useMe';
import {useSsr} from '@/util/hooks/useSsr';
import React, {lazy, Suspense, useEffect, useState} from 'react';
import {useRouteMatch} from 'react-router-dom';

const RecapStory = lazy(() => import('@/components/recap/RecapStory'));

export default function RecapShared() {
	const match = useRouteMatch<{code: string}>();
	const code = match.params.code;
	const me = useMe();
	const [prefetched] = useSsr<SharedRecap>(getSharedRecapKey(code));
	const fetched = api.recap.getByCode.useQuery({code}, {enabled: !prefetched, retry: false});
	const [mounted, setMounted] = useState(false);
	const shared = prefetched ?? fetched.data;

	useEffect(() => setMounted(true), []);

	function leave() {
		window.location.href = me ? '/stats?recap=1' : '/';
	}

	if (!shared) {
		return (
			<div className="recap-page">
				<Header path={`/recap/${code}`} title="CubeDesk recap" />
				{fetched.isError && (
					<div className="recap-page-missing">
						<h1>This recap isn&apos;t available</h1>
						<p>The link may have been turned off by its owner.</p>
						<Button className="rounded-full" onClick={leave}>
							Open CubeDesk
						</Button>
					</div>
				)}
			</div>
		);
	}

	const {recap} = shared;
	const owner = shared.username ?? 'A cuber';
	const solves = `${recap.solveCount.toLocaleString('en-US')} ${recap.solveCount === 1 ? 'solve' : 'solves'}`;
	const days = `${recap.daysPracticed} ${recap.daysPracticed === 1 ? 'day' : 'days'}`;

	return (
		<div className="recap-page">
			<Header
				path={`/recap/${code}`}
				title={`${owner}'s ${recap.year} recap | CubeDesk`}
				description={`${owner} timed ${solves} across ${days} of practice in ${recap.year}. Watch their year in cubing on CubeDesk.`}
			/>
			{mounted && (
				<Suspense fallback={null}>
					<RecapStory
						recap={recap}
						matches={shared.matches}
						community={shared.community}
						years={[recap.year]}
						owner={owner}
						onClose={leave}
					/>
				</Suspense>
			)}
		</div>
	);
}
