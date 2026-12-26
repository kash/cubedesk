import Foundation

struct BluetoothAdvertisement: Sendable {
	let id: UUID
	let name: String?
	let signalStrength: Int
	let manufacturerData: [UInt8]?
}
