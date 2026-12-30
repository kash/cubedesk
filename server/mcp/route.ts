import {getPrisma} from '@/server/database';
import {createModerationServer} from '@/server/mcp/moderation';
import {authenticateModerationToken} from '@/server/models/moderation_access';
import {reportError} from '@/server/services/errors';
import {allowRequest} from '@/server/services/rate_limit';
import {getClientIp} from '@/server/util/client_ip';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import express, {Request, Response} from 'express';

export const moderationRoute = express.Router();

moderationRoute.use((req, res, next) => {
	res.set('Cache-Control', 'no-store');
	if (req.headers.origin !== undefined) return res.sendStatus(403);
	if (req.method !== 'POST') return res.set('Allow', 'POST').sendStatus(405);
	if (!req.headers.authorization) return res.set('WWW-Authenticate', 'Bearer').sendStatus(401);
	next();
});

async function handleRequest(req: Request, res: Response) {
	const ipAddress = getClientIp(req);
	if (!(await allowRequest('moderation', ipAddress))) return res.sendStatus(429);
	const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
	const access = token && (await authenticateModerationToken(token));
	if (!access) return res.set('WWW-Authenticate', 'Bearer').sendStatus(401);
	if (!req.is('application/json') || !req.body || Array.isArray(req.body)) {
		return res.sendStatus(400);
	}

	const server = createModerationServer(
		{user: access.user, ipAddress, req, res, prisma: getPrisma()},
		access.allowWrites,
	);
	const transport = new StreamableHTTPServerTransport({
		sessionIdGenerator: undefined,
		enableJsonResponse: true,
	});
	res.on('close', () => void server.close());
	await server.connect(transport);
	await transport.handleRequest(req, res, req.body);
}

moderationRoute.post('/', express.json({limit: '16kb', inflate: false}), (req, res) => {
	handleRequest(req, res).catch((error) => {
		reportError('Moderation MCP request failed', error);
		if (!res.headersSent) res.sendStatus(500);
	});
});
