import CubeDeskCore
import Foundation

struct RemoteID: Decodable, Sendable {
	let id: String
}

struct RemoteOwnedRecord: Decodable, Sendable {
	let id: String
	let user_id: String
}

struct RemoteSolve: Decodable, Sendable {
	let id: String
	let time: Double
	let raw_time: Double?
	let event_type: String?
	let session_id: String?
	let trainer_name: String?
	let bulk: Bool
	let scramble: String?
	let from_timer: Bool
	let training_session_id: String?
	let dnf: Bool
	let plus_two: Bool
	let is_smart_cube: Bool
	let created_at: String
	let started_at: Int64?
	let ended_at: Int64?
}

struct RemoteSession: Decodable, Sendable {
	let id: String
	let name: String
	let order: Int
	let created_at: String

	var session: Session {
		Session(id: id, name: name, order: order, createdAt: ServerDate.parse(created_at) ?? .now)
	}
}

struct RemoteChanges: Decodable, Sendable {
	let rev: Int
	let solves: [RemoteSolve]
	let sessions: [RemoteSession]
	let deletedSolveIds: [String]
	let deletedSessionIds: [String]
	let solveCount: Int
	let sessionCount: Int
}

struct RemoteUser: Decodable, Sendable {
	struct Profile: Decodable, Sendable {
		let pfp_image: Image?
	}

	struct Image: Decodable, Sendable {
		let storage_path: String?
	}

	let id: String
	let username: String?
	let email: String
	let profile: Profile?
}

struct RemoteEventType: Decodable, Sendable {
	let id: String
	let name: String
	let scramble: String

	var eventType: EventType {
		EventType(id: id, name: name, scramble: scramble)
	}
}

struct RemoteSmartDevice: Decodable, Sendable {
	let id: String
	let name: String
	let internal_name: String
	let device_id: String
	let created_at: String
	let solves: Count?

	struct Count: Decodable, Sendable {
		let value: Int

		init(from decoder: any Decoder) throws {
			value = try decoder.unkeyedContainer().count ?? 0
		}
	}

	var device: SmartDevice {
		SmartDevice(
			id: id,
			name: name,
			originalName: internal_name,
			deviceID: device_id,
			createdAt: ServerDate.parse(created_at) ?? .now,
			solveCount: solves?.value ?? 0
		)
	}
}

struct RemoteSettings: Decodable, Sendable {
	let values: [String: SettingValue]
	let eventTypes: [EventType]

	private struct Key: CodingKey {
		let stringValue: String
		var intValue: Int? { nil }

		init(stringValue: String) {
			self.stringValue = stringValue
		}

		init?(intValue: Int) {
			return nil
		}
	}

	init() {
		values = [:]
		eventTypes = []
	}

	init(from decoder: any Decoder) throws {
		let container = try decoder.container(keyedBy: Key.self)
		var values: [String: SettingValue] = [:]
		for name in SyncedSetting.serverNames {
			values[name] = try? container.decode(SettingValue.self, forKey: Key(stringValue: name))
		}
		self.values = values
		let eventTypes = try? container.decode([RemoteEventType].self, forKey: Key(stringValue: "custom_event_types"))
		self.eventTypes = eventTypes?.map(\.eventType) ?? []
	}
}

struct RemoteSolveDetails: Decodable, Sendable {
	struct Device: Decodable, Sendable {
		let name: String
	}

	let id: String
	let user_id: String
	let notes: String?
	let inspection_time: Double?
	let smart_device_id: String?
	let smart_turn_count: Int?
	let smart_turns: String?
	let share_code: String?
	let smart_device: Device?
	let solve_method_steps: [SolveStep]
}
