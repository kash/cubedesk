import type {TRPCContext} from '@/server/trpc/context';
import type {CallToolResult} from '@modelcontextprotocol/sdk/types.js';
import {reportError} from '@/server/services/errors';
import {TRPCError} from '@trpc/server';

export type AdminContext = TRPCContext & {user: NonNullable<TRPCContext['user']>};

async function checkTarget(ctx: AdminContext, userId: unknown) {
	if (typeof userId !== 'string') throw new TRPCError({code: 'BAD_REQUEST'});
	const target = await ctx.prisma.userAccount.findUnique({
		where: {id: userId},
		select: {admin: true},
	});
	if (!target) throw new TRPCError({code: 'NOT_FOUND', message: 'User not found'});
	if (target.admin) {
		throw new TRPCError({code: 'FORBIDDEN', message: 'Cannot moderate an admin.'});
	}
}

export async function runModerationTool(
	ctx: AdminContext,
	name: string,
	{userId, reportId, warningId, minutes, refundMatchIds}: Record<string, unknown>,
	readOnly: boolean,
	run: () => Promise<unknown>,
): Promise<CallToolResult> {
	const details = (status: string) =>
		JSON.stringify({
			adminId: ctx.user.id,
			userId,
			reportId,
			warningId,
			minutes,
			refundMatchIds,
			status,
		});
	let auditId: string | undefined;
	let status = 'failed';
	try {
		const audit = await ctx.prisma.actionLog.create({
			data: {
				user_email: ctx.user.email,
				action_type: 'mcp.' + name,
				action_details: details('started'),
			},
			select: {id: true},
		});
		auditId = audit.id;
		if (!readOnly) await checkTarget(ctx, userId);
		const result = await run();
		status = 'completed';
		return {content: [{type: 'text', text: JSON.stringify(result)}]};
	} catch (error) {
		let text = 'Moderation request failed. Check current state before retrying.';
		if (error instanceof TRPCError && error.code !== 'INTERNAL_SERVER_ERROR') {
			text = error.message;
		} else {
			reportError('Moderation MCP tool failed', error, {name});
		}
		return {isError: true, content: [{type: 'text', text}]};
	} finally {
		if (auditId) {
			await ctx.prisma.actionLog
				.update({where: {id: auditId}, data: {action_details: details(status)}})
				.catch((error) =>
					reportError('Could not finalize moderation audit', error, {name}),
				);
		}
	}
}
