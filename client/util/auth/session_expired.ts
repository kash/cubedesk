import type {AppRouter} from '@/server/trpc/router';
import type {TRPCLink} from '@trpc/client';
import {getMe} from '@/components/store';
import {endSession} from '@/util/auth/session';
import {observable} from '@trpc/server/observable';

export function sessionHeaders() {
	const userId = typeof window === 'undefined' ? null : getMe()?.id;
	return userId ? {'x-cubedesk-user-id': userId} : {};
}

export const sessionExpiredLink: TRPCLink<AppRouter> = () => {
	return ({next, op}) =>
		observable((observer) =>
			next(op).subscribe({
				next: (value) => {
					if (
						op.path === 'user.me' &&
						'data' in value.result &&
						value.result.data === null
					) {
						void endSession('expired');
					}
					observer.next(value);
				},
				complete: () => observer.complete(),
				error: (err) => {
					if (err.data?.code === 'UNAUTHORIZED') {
						void endSession('expired');
					}

					observer.error(err);
				},
			}),
		);
};
