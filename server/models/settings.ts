import type {Prisma, Setting} from '@/generated/prisma/client';
import type {StatsModule} from '@/types/stats-module';
import {getPrisma} from '@/server/database';
import {generateUUID} from '@/shared/code';
import {UserAccount} from '@/types/user';

export function getSettingsByUserId(userId: string) {
	return getPrisma().setting.findUnique({
		where: {
			user_id: userId,
		},
		include: {
			custom_event_types: true,
		},
	});
}

export function getStatsModuleFromSettings(settings: Pick<Setting, 'stats_module_json'> | null): StatsModule | null {
	if (settings?.stats_module_json) {
		return JSON.parse(settings.stats_module_json);
	}

	return null;
}

export function createSetting(user: UserAccount) {
	return getPrisma().setting.create({
		data: {
			id: generateUUID(),
			user_id: user.id,
		},
	});
}

export function setSettingByUserId<T extends keyof Setting>(userId: string, key: T, value: Setting[T]) {
	return getPrisma().setting.update({
		where: {
			user_id: userId,
		},
		data: {
			[key]: value,
		},
	});
}

export function updateSettings(userId: string, data: Prisma.SettingUpdateInput) {
	return getPrisma().setting.update({
		where: {
			user_id: userId,
		},
		data,
	});
}

// Mirrors the @default(...) attributes on the Setting model in schema.prisma.
// Reset must be an update, never delete-and-recreate: CustomEventType cascades
// off Setting.user_id, so deleting the row wipes the user's custom event types.
// session_id is intentionally left alone (active-session state, not a preference).
const defaultSettings = {
	focus_mode: false,
	freeze_time: 0.2,
	inspection: false,
	manual_entry: false,
	inspection_delay: 15,
	inverse_time_list: false,
	hide_time_when_solving: false,
	whole_seconds_when_solving: false,
	nav_collapsed: false,
	pb_confetti: true,
	play_inspection_sound: false,
	zero_out_time_after_solve: false,
	confirm_delete_solve: false,
	require_period_in_manual_time_entry: false,
	event_type: '333',
	timer_decimal_points: 2,
	beta_tester: false,
	use_space_with_smart_cube: false,
	record_smart_cube_cases: true,
	inspection_auto_start: false,
	stats_module_json: null,
} satisfies Prisma.SettingUpdateInput;

export function resetSetting(userId: string) {
	return getPrisma().setting.update({
		where: {
			user_id: userId,
		},
		data: defaultSettings,
		include: {
			custom_event_types: true,
		},
	});
}
