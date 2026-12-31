import type {UserAccountForAdmin} from '@/types/user';

export interface BanLog {
	id: string;
	created_by_id: string | null;
	banned_user_id: string;
	reason: string;
	active: boolean;
	banned_until: Date | null;
	minutes: number | null;
	forever: boolean;
	created_at: Date;
	created_by?: UserAccountForAdmin | null;
	banned_user?: UserAccountForAdmin;
}

export interface BanUserInput {
	user_id: string;
	reason: string;
	// Set to -1 for forever
	minutes: number;
	delete_published_solves: boolean;
	refundMatchIds: string[];
}
