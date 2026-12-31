import {getPrisma} from '@/server/database';
import {reportSelect} from '@/types/report';

const identity = {id: true, username: true} as const;
const newest = [{created_at: 'desc' as const}, {id: 'desc' as const}];
const history = {orderBy: newest, take: 20};
const banSelect = {
	id: true,
	created_at: true,
	reason: true,
	active: true,
	refunded_match_ids: true,
	forever: true,
	banned_until: true,
	created_by: {select: identity},
} as const;

export function getModerationHistory(userId: string) {
	return getPrisma().userAccount.findUnique({
		where: {id: userId},
		select: {
			...identity,
			created_at: true,
			admin: true,
			banned_until: true,
			banned_forever: true,
			_count: {select: {bans: true, warnings: true, reports_for: true, chat_messages: true}},
			bans: {...history, select: banSelect},
			warnings: {
				...history,
				select: {
					id: true,
					reason: true,
					created_at: true,
					email_status: true,
					refunded_match_ids: true,
					created_by: {select: identity},
				},
			},
			reports_for: {...history, select: {...reportSelect, match_id: true, resolved_at: true}},
			chat_messages: {
				...history,
				select: {created_at: true, message: true, bad_words: true, match_session_id: true},
			},
		},
	});
}

interface Page {
	page: number;
	pageSize: number;
}

export function getOpenReports({page, pageSize, userId}: Page & {userId?: string}) {
	return getPrisma().report.findMany({
		where: {reported_user_id: userId, resolved_at: null},
		orderBy: newest,
		skip: page * pageSize,
		take: pageSize + 1,
		select: {
			...reportSelect,
			match_id: true,
			reported_user: {select: identity},
			match: {
				select: {
					spectate_code: true,
					match_session_id: true,
					winner_id: true,
					solves: {
						orderBy: {created_at: 'asc'},
						take: 20,
						select: {
							user_id: true,
							event_type: true,
							time: true,
							dnf: true,
							plus_two: true,
						},
					},
				},
			},
		},
	});
}

export function getBanHistory({
	page,
	pageSize,
	since,
	forever,
}: Page & {since?: string; forever?: boolean}) {
	return getPrisma().banLog.findMany({
		where: {forever, created_at: since ? {gte: new Date(since)} : undefined},
		orderBy: newest,
		skip: page * pageSize,
		take: pageSize + 1,
		select: {...banSelect, banned_user: {select: identity}},
	});
}
