import type {AppRouter} from '@/server/trpc/router';
import type {Request} from 'express';
import type {Store} from 'redux';

export type ServerCaller = ReturnType<AppRouter['createCaller']>;

export type PrefetchData = (store: Store<any>, req: Request, caller: ServerCaller) => Promise<unknown>;

export function toWireFormat(value: unknown): unknown {
	return JSON.parse(JSON.stringify(value));
}
