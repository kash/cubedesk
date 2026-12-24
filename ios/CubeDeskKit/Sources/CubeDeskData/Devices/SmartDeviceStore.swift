import CubeDeskCore
import Foundation
import Observation

@MainActor
@Observable
public final class SmartDeviceStore {
	public private(set) var devices: [SmartDevice] = []

	@ObservationIgnored private var store: LocalStore?

	init() {}

	public func device(id: String) -> SmartDevice? {
		let id = store?.aliases[id] ?? id
		return devices.first { $0.id == id }
	}

	@discardableResult
	public func register(name: String, deviceID: String) -> SmartDevice {
		if let known = devices.first(where: { $0.deviceID == deviceID }) { return known }
		let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
		let name = trimmed.isEmpty ? "Smart cube" : trimmed
		let device = SmartDevice(name: name, originalName: name, deviceID: deviceID)
		devices.append(device)
		store?.submit(.createSmartDevice(id: device.id, name: name, deviceID: deviceID))
		return device
	}

	public func rename(_ id: String, to name: String) {
		let name = name.trimmingCharacters(in: .whitespacesAndNewlines)
		let id = store?.aliases[id] ?? id
		guard !name.isEmpty, let index = devices.firstIndex(where: { $0.id == id }) else { return }
		devices[index].name = name
		store?.submit(.renameSmartDevice(id: id, name: name))
	}

	public func delete(_ id: String) {
		let id = store?.aliases[id] ?? id
		devices.removeAll { $0.id == id }
		store?.submit(.deleteSmartDevice(id: id))
	}

	func attach(_ store: LocalStore, devices: [SmartDevice]) {
		self.store = store
		self.devices = devices
	}

	func integrate(_ result: ServerDataResult) {
		var devices = result.smartDevices
		for operation in store?.unwrittenOperations ?? [] {
			switch operation {
			case .createSmartDevice(let id, let name, let deviceID):
				if !devices.contains(where: { $0.id == id }) {
					devices.append(SmartDevice(id: id, name: name, originalName: name, deviceID: deviceID))
				}
			case .renameSmartDevice(let id, let name):
				if let index = devices.firstIndex(where: { $0.id == id }) { devices[index].name = name }
			case .deleteSmartDevice(let id):
				devices.removeAll { $0.id == id }
			default:
				break
			}
		}
		if devices != self.devices { self.devices = devices }
	}
}
