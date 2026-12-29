struct GATTCharacteristic: Hashable, Sendable {
	let service: String
	let id: String

	init(service: String, id: String) {
		self.service = service
		self.id = id
	}

	static func fullID(_ short: String) -> String {
		"0000\(short)-0000-1000-8000-00805f9b34fb"
	}
}
