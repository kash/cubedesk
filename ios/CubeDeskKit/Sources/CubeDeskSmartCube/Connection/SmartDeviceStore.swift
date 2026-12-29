import Foundation

@MainActor
struct SmartDeviceStore {
	struct Device {
		let id: UUID
		let name: String
	}

	enum Kind: String {
		case cube = "smartCube"
		case timer = "smartTimer"
	}

	private static let addressesKey = "smartCube.macAddresses"

	let defaults: UserDefaults

	func lastDevice(_ kind: Kind) -> Device? {
		guard
			let saved = defaults.dictionary(forKey: "\(kind.rawValue).lastDevice") as? [String: String],
			let id = saved["id"].flatMap(UUID.init(uuidString:)),
			let name = saved["name"]
		else { return nil }
		return Device(id: id, name: name)
	}

	func setLastDevice(_ device: Device?, kind: Kind) {
		defaults.set(
			device.map { ["id": $0.id.uuidString, "name": $0.name] },
			forKey: "\(kind.rawValue).lastDevice"
		)
	}

	func address(for id: UUID) -> MACAddress? {
		(addresses[id.uuidString]).flatMap { MACAddress($0) }
	}

	func setAddress(_ address: MACAddress, for id: UUID) {
		defaults.set(
			addresses.merging([id.uuidString: address.description]) { $1 }, forKey: Self.addressesKey
		)
	}

	private var addresses: [String: String] {
		defaults.dictionary(forKey: Self.addressesKey) as? [String: String] ?? [:]
	}
}
