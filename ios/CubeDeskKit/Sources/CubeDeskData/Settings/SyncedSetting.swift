import CubeDeskCore
import Foundation

struct SyncedSetting: Sendable {
	let name: String
	let read: @Sendable (AppSettings) -> SettingValue?
	let write: @Sendable (inout AppSettings, SettingValue) -> Void

	static let quickStatsName = "stats_module_json"

	static let serverNames = all.map(\.name) + [quickStatsName]

	static let all: [SyncedSetting] = [
		.bool("focus_mode", \.focusMode),
		.number("freeze_time", \.freezeTime),
		.bool("inspection", \.inspection),
		.bool("manual_entry", \.manualEntry),
		.integer("inspection_delay", \.inspectionDelay),
		.bool("inverse_time_list", \.inverseTimeList),
		.bool("hide_time_when_solving", \.hideTimeWhenSolving),
		.bool("inspection_auto_start", \.inspectionAutoStart),
		.bool("pb_confetti", \.pbConfetti),
		.bool("play_inspection_sound", \.playInspectionSound),
		.bool("zero_out_time_after_solve", \.zeroOutTimeAfterSolve),
		.bool("confirm_delete_solve", \.confirmDeleteSolve),
		.integer("timer_decimal_points", \.timerDecimalPoints),
		.eventType,
		.session,
	]

	private static func bool(
		_ name: String,
		_ path: WritableKeyPath<AppSettings, Bool> & Sendable
	) -> SyncedSetting {
		SyncedSetting(name: name) {
			.bool($0[keyPath: path])
		} write: { settings, value in
			if case .bool(let value) = value { settings[keyPath: path] = value }
		}
	}

	private static func number(
		_ name: String,
		_ path: WritableKeyPath<AppSettings, Double> & Sendable
	) -> SyncedSetting {
		SyncedSetting(name: name) {
			.number($0[keyPath: path])
		} write: { settings, value in
			if case .number(let value) = value { settings[keyPath: path] = value }
		}
	}

	private static func integer(
		_ name: String,
		_ path: WritableKeyPath<AppSettings, Int> & Sendable
	) -> SyncedSetting {
		SyncedSetting(name: name) {
			.number(Double($0[keyPath: path]))
		} write: { settings, value in
			if case .number(let value) = value { settings[keyPath: path] = Int(value) }
		}
	}

	private static let eventType = SyncedSetting(name: "event_type") {
		.text($0.eventType)
	} write: { settings, value in
		if case .text(let value) = value { settings.eventType = value }
	}

	private static let session = SyncedSetting(name: "session_id") {
		$0.sessionID.map { .text($0) }
	} write: { settings, value in
		if case .text(let value) = value { settings.sessionID = value.isEmpty ? nil : value }
	}
}

struct QuickStatsModule: Codable, Sendable {
	let blocks: [QuickStatBlock]
}

extension AppSettings {
	init(syncedValues: [String: SettingValue], device: DeviceSettings) {
		self.init()
		self.device = device
		apply(syncedValues)
	}

	mutating func apply(_ values: [String: SettingValue]) {
		for setting in SyncedSetting.all {
			if let value = values[setting.name] { setting.write(&self, value) }
		}
		switch values[SyncedSetting.quickStatsName] {
		case .text(let json):
			if let module = try? JSONDecoder().decode(QuickStatsModule.self, from: Data(json.utf8)) {
				quickStatBlocks = module.blocks
			}
		case .null:
			quickStatBlocks = QuickStatBlock.defaults
		default:
			break
		}
	}

	func syncedChanges(since old: AppSettings) -> [String: SettingValue] {
		SyncedSetting.all.reduce(into: [:]) { changes, setting in
			let value = setting.read(self)
			if value != setting.read(old) { changes[setting.name] = value }
		}
	}

	mutating func resetToDefaults() {
		var defaults = AppSettings()
		defaults.sessionID = sessionID
		defaults.device = device
		self = defaults
	}
}
