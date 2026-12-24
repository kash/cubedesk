import CubeDeskCore
import Foundation

struct GuestData: Sendable {
	let databaseID: String
	let sessions: [Session]
	let solves: [SolvePayload]
	let settings: [String: SettingValue]
	let eventTypes: [EventType]
	let smartDevices: [SmartDevice]
}

extension Database {
	func guestData() throws -> GuestData {
		GuestData(
			databaseID: try metadata(.databaseID) ?? "",
			sessions: try sessions(),
			solves: try payloads(),
			settings: try settingValues(),
			eventTypes: try eventTypes(),
			smartDevices: try smartDevices()
		)
	}

	func merge(_ guest: GuestData, includingSettings: Bool) throws {
		guard try metadata(.mergedGuestID) != guest.databaseID else { return }
		try connection.transaction {
			let usedSessions = Set(guest.solves.compactMap(\.session_id))
			let usedDevices = Set(guest.solves.compactMap(\.smart_device_id))

			for type in guest.eventTypes {
				try perform(.createEventType(id: type.id, name: type.name, scramble: type.scramble))
			}
			for device in guest.smartDevices where usedDevices.contains(device.id) {
				try perform(.createSmartDevice(id: device.id, name: device.originalName, deviceID: device.deviceID))
				if device.name != device.originalName {
					try perform(.renameSmartDevice(id: device.id, name: device.name))
				}
			}
			for session in guest.sessions.reversed() where usedSessions.contains(session.id) {
				try perform(.createSession(id: session.id, name: session.name, createdAt: session.createdAt))
			}
			for solve in guest.solves { try perform(.createSolve(solve)) }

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
			try setMetadata(.mergedGuestID, guest.databaseID)
		}
	}
}
