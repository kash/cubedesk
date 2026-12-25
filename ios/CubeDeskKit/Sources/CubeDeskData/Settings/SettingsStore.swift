import CubeDeskCore
import Foundation
import Observation

public enum EventTypeError: LocalizedError {
	case emptyName
	case alreadyExists

	public var errorDescription: String? {
		switch self {
		case .emptyName: "Enter a name for the event type."
		case .alreadyExists: "Event type already exists"
		}
	}
}

@MainActor
@Observable
@dynamicMemberLookup
public final class SettingsStore {
	public private(set) var values: AppSettings
	public private(set) var customEventTypes: [EventType] = []

	@ObservationIgnored public var isTiming = false {
		didSet { if oldValue, !isTiming { onTimingEnded?() } }
	}

	@ObservationIgnored var onTimingEnded: (() -> Void)?
	@ObservationIgnored private var store: LocalStore?
	@ObservationIgnored private let deviceState: DeviceStateStore

	init(deviceState: DeviceStateStore) {
		self.deviceState = deviceState
		values = AppSettings(syncedValues: [:], device: deviceState.value.settings)
	}

	public subscript<Value>(dynamicMember path: WritableKeyPath<AppSettings, Value>) -> Value {
		get { values[keyPath: path] }
		set { update { $0[keyPath: path] = newValue } }
	}

	public func update(_ change: (inout AppSettings) -> Void) {
		let old = values
		var new = old
		change(&new)
		if new == old { return }
		values = new

		if new.device != old.device { deviceState.update { $0.settings = new.device } }
		let changes = new.syncedChanges(since: old)
		if !changes.isEmpty { store?.submit(.updateSettings(changes)) }
		if new.quickStatBlocks != old.quickStatBlocks { store?.submit(.updateQuickStats(new.quickStatBlocks)) }
	}

	public func resetToDefaults() {
		values.resetToDefaults()
		store?.submit(.resetSettings)
	}

	public var eventTypes: [EventType] {
		EventType.defaults + customEventTypes
	}

	public var currentEvent: EventType {
		event(id: values.eventType) ?? EventType.defaults[0]
	}

	public func event(id: String) -> EventType? {
		let current = store?.aliases[id] ?? id
		return EventType.builtIn(id: id) ?? customEventTypes.first { $0.id == current || $0.id == id }
	}

	@discardableResult
	public func createEventType(name: String, scramble: String) throws -> EventType {
		let name = name.trimmingCharacters(in: .whitespacesAndNewlines)
		if name.isEmpty { throw EventTypeError.emptyName }
		if EventType.builtIn(id: name) != nil || customEventTypes.contains(where: { $0.name == name }) {
			throw EventTypeError.alreadyExists
		}

		let eventType = EventType(id: UUID().uuidString.lowercased(), name: name, scramble: scramble)
		customEventTypes.append(eventType)
		store?.submit(.createEventType(id: eventType.id, name: name, scramble: scramble))
		return eventType
	}

	public func deleteEventType(id: String) {
		let id = store?.aliases[id] ?? id
		customEventTypes.removeAll { $0.id == id }
		if values.eventType == id { update { $0.eventType = "333" } }
		store?.submit(.deleteEventType(id: id))
	}

	func attach(_ store: LocalStore, settings: [String: SettingValue], eventTypes: [EventType]) {
		self.store = store
		load(settings, eventTypes)
	}

	func integrate(_ result: ServerDataResult) {
		load(result.settings, result.eventTypes)
	}

	func ensureKnownEvent() {
		if event(id: values.eventType) == nil { update { $0.eventType = "333" } }
	}

	private func load(_ settings: [String: SettingValue], _ eventTypes: [EventType]) {
		var values = AppSettings(syncedValues: settings, device: values.device)
		var customEventTypes = eventTypes
		for operation in store?.unwrittenOperations ?? [] {
			switch operation {
			case .updateSettings(let changes): values.apply(changes)
			case .updateQuickStats(let blocks): values.quickStatBlocks = blocks
			case .resetSettings: values.resetToDefaults()
			case .createEventType(let id, let name, let scramble):
				customEventTypes.removeAll { $0.id == id }
				customEventTypes.append(EventType(id: id, name: name, scramble: scramble))
			case .deleteEventType(let id): customEventTypes.removeAll { $0.id == id }
			default: break
			}
		}
		if values != self.values { self.values = values }
		if customEventTypes != self.customEventTypes { self.customEventTypes = customEventTypes }
	}
}
