import type {Prisma} from '@/generated/prisma/client';
import type {PublicUser} from '@/types/user';

export const reportSelect = {
	id: true,
	created_at: true,
	reason: true,
	match: {select: {spectate_code: true}},
	created_by: {select: {username: true}},
} satisfies Prisma.ReportSelect;

export type ReportWithCreator = Prisma.ReportGetPayload<{select: typeof reportSelect}>;

// Unresolved reports grouped per reported user
export interface ReportSummary {
	user: PublicUser;
	count: number;
	first_report: Date;
	last_report: Date;
	reports: ReportWithCreator[];
}
