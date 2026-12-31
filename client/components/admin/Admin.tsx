import Empty from '@/components/common/Empty';
import HorizontalNav from '@/components/common/HorizontalNav';
import PageTitle from '@/components/common/PageTitle';
import {useMe} from '@/util/hooks/useMe';
import React from 'react';

const TABS = [
	{id: 'metrics', link: '/admin/metrics', value: 'Metrics'},
	{id: '1v1', link: '/admin/1v1', value: '1v1'},
	{id: 'algorithms', link: '/admin/algorithms', value: 'Algorithms'},
	{
		id: 'reports',
		link: '/admin/reports',
		value: 'Reports',
	},
	{
		id: 'users',
		link: '/admin/users',
		value: 'Users',
	},
];

interface Props {
	path: string;
	children: React.ReactNode;
}

export default function Admin(props: Props) {
	const {path, children} = props;
	const page = path.split('/')[2];
	const me = useMe();

	if (!me?.admin) {
		return (
			<div className="mx-auto w-full max-w-[700px]">
				<Empty text="You don't have access to this page" />
			</div>
		);
	}

	return (
		<div>
			<PageTitle pageName="Admin">
				<HorizontalNav tabId={page} tabs={TABS} />
			</PageTitle>
			{children}
		</div>
	);
}
