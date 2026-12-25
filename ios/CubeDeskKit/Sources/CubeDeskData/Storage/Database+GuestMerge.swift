import CubeDeskCore
import Foundation

struct GuestData: Sendable {
	let sessions: [Session]
	let solves: [SolvePayload]
	let settings: [String: SettingValue]
	let eventTypes: [EventType]
	let smartDevices: [SmartDevice]
}

extension Database {
	func guestData() throws -> GuestData {
		GuestData(
			sessions: try sessions(),
			solves: try payloads(),
			settings: try settingValues(),
			eventTypes: try eventTypes(),
			smartDevices: try smartDevices()
		)
	}

	func merge(_ guest: GuestData, includingSettings: Bool, timerBackground: String? = nil) throws -> StoredData {
		try connection.transaction {
			let merged = Set(try connection.query("SELECT id FROM merged_solves") { $0.text(0) })
			let solves = guest.solves.filter { !merged.contains($0.id) }
			let usedSessions = Set(solves.compactMap(\.session_id))
			let usedDevices = Set(solves.compactMap(\.smart_device_id))
			let knownSessions = Set(try sessions().map(\.id))
			let knownDevices = Set(try smartDevices().map(\.id))
			let knownEventTypes = Set(try eventTypes().map(\.id))

			for type in guest.eventTypes where !knownEventTypes.contains(current(type.id)) {
				try perform(.createEventType(id: type.id, name: type.name, scramble: type.scramble))
			}
			for device in guest.smartDevices
			where usedDevices.contains(device.id) && !knownDevices.contains(current(device.id)) {
				try perform(.createSmartDevice(id: device.id, name: device.originalName, deviceID: device.deviceID))
				if device.name != device.originalName {
					try perform(.renameSmartDevice(id: device.id, name: device.name))
				}
			}
			for session in guest.sessions.reversed()
			where usedSessions.contains(session.id) && !knownSessions.contains(current(session.id)) {
				try perform(.createSession(id: session.id, name: session.name, createdAt: session.createdAt))
			}
			for solve in solves {
				try perform(.createSolve(solve))
				try connection.run("INSERT INTO merged_solves (id) VALUES (?)", .text(solve.id))
			}

			var settings = includingSettings ? guest.settings : [:]
			let quickStats = settings.removeValue(forKey: SyncedSetting.quickStatsName)
			settings["session_id"] = nil
			if case .text(let sessionID) = guest.settings["session_id"], usedSessions.contains(sessionID) {
				settings["session_id"] = .text(sessionID)
				settings["event_type"] = guest.settings["event_type"] ?? .text("333")
			}
			if !settings.isEmpty { try perform(.updateSettings(settings)) }
			if case .text(let json) = quickStats {
				let module = try JSONDecoder().decode(QuickStatsModule.self, from: Data(json.utf8))
				try perform(.updateQuickStats(module.blocks))
			}
			if let timerBackground { try perform(.uploadTimerBackground(fileName: timerBackground)) }
			return try storedData()
		}
	}

	private func current(_ id: String) -> String {
		aliases[id] ?? id
	}
}
