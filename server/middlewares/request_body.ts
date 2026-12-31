import type {NextFunction, Request, Response} from 'express';
import {getMe} from '@/server/util/auth';
import {MAX_CSV_BYTES} from '@/shared/algorithms/catalog';
import {MAX_IMAGE_BASE64_LENGTH} from '@/shared/request_limits';
import {TRPCError} from '@trpc/server';
import {getHTTPStatusCodeFromError} from '@trpc/server/http';
import {TRPC_ERROR_CODES_BY_KEY} from '@trpc/server/rpc';
import express from 'express';

const DEFAULT_LIMIT = 512 * 1024;

function bodyPolicy(limit: number, adminOnly = false) {
	return {
		limit,
		adminOnly,
		parse: express.text({type: 'application/json', limit, inflate: false}),
	};
}

const defaultBody = bodyPolicy(DEFAULT_LIMIT);
const image = bodyPolicy(MAX_IMAGE_BASE64_LENGTH + 4096);
const csv = bodyPolicy(2 * MAX_CSV_BYTES + 4096, true);
const largeRequests = new Map([
	['/trpc/imports.run', bodyPolicy(48 * 1024 * 1024)],
	['/trpc/demoSolve.import', bodyPolicy(10 * 1024 * 1024)],
	['/trpc/profile.uploadPfp', image],
	['/trpc/profile.uploadHeader', image],
	['/trpc/timerBackground.upload', image],
	['/trpc/adminTrainer.previewImport', csv],
	['/trpc/adminTrainer.confirmImport', csv],
	['/trpc/adminAlgorithms.previewImport', csv],
	['/trpc/adminAlgorithms.confirmImport', csv],
]);

function rejectBody(res: Response, code: TRPCError['code'], message: string) {
	const httpStatus = getHTTPStatusCodeFromError(new TRPCError({code}));
	res.status(httpStatus).json({
		error: {code: TRPC_ERROR_CODES_BY_KEY[code], message, data: {code, httpStatus}},
	});
}

export async function parseRequestBody(req: Request, res: Response, next: NextFunction) {
	const policy = req.method === 'POST' ? largeRequests.get(req.path) : undefined;
	const {limit, parse} = policy ?? defaultBody;
	const length = Number(req.headers['content-length'] ?? 0);
	const chunked = req.headers['transfer-encoding'] !== undefined;
	const tooLarge = () =>
		rejectBody(
			res,
			'PAYLOAD_TOO_LARGE',
			'Request too large. Try a smaller file or fewer items.',
		);

	if (length > limit) return tooLarge();
	if (
		(chunked || length > 0) &&
		req.method === 'POST' &&
		req.path.startsWith('/trpc/') &&
		!req.is('application/json')
	) {
		return rejectBody(res, 'UNSUPPORTED_MEDIA_TYPE', 'Expected a JSON request.');
	}

	if (policy && (chunked || length > DEFAULT_LIMIT)) {
		try {
			const user = await getMe(req);
			if (!user) return rejectBody(res, 'UNAUTHORIZED', 'Please log in before uploading.');
			if (user.banned_until || user.banned_forever || (policy.adminOnly && !user.admin)) {
				return rejectBody(res, 'FORBIDDEN', 'You cannot upload this file.');
			}
		} catch (error) {
			return next(error);
		}
	}

	parse(req, res, (error) => {
		if (error?.status === 413) return tooLarge();
		if (error?.status === 415) {
			return rejectBody(res, 'UNSUPPORTED_MEDIA_TYPE', 'Send uncompressed UTF-8 JSON.');
		}
		next(error);
	});
}
