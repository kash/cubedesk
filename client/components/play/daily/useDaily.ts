import type {trpc} from '@/util/trpc';
import {api} from '@/util/api';
import {useEffect, useState} from 'react';

export type Daily = Awaited<ReturnType<typeof trpc.dailyScramble.today.query>>;
export type Attempt = NonNullable<Daily['attempt']>;

export function useDaily() {
	const query = api.dailyScramble.today.useQuery();
	const {data, dataUpdatedAt, refetch} = query;
	const offset = data ? dataUpdatedAt - data.now : 0;
	useEffect(() => {
		if (!data) return;
		const timeout = window.setTimeout(
			() => void refetch(),
			data.resetsAt + offset - Date.now(),
		);
		return () => clearTimeout(timeout);
	}, [data, offset, refetch]);
	return {...query, offset};
}

export function useRemaining(deadline: number) {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const timer = window.setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, []);
	return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function clock(seconds: number) {
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	return [hours, minutes, seconds % 60].map((v) => String(v).padStart(2, '0')).join(':');
}
