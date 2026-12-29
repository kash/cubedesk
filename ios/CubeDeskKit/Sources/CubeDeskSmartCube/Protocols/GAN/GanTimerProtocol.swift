// Adapted from gan-web-bluetooth (MIT) by Andy Fedotov
enum GanTimerProtocol {
	static let service = GATTCharacteristic.fullID("fff0")
	static let state = GATTCharacteristic(service: service, id: GATTCharacteristic.fullID("fff5"))
	static let namePrefixes = ["GAN", "Gan", "gan"]

	static func matches(_ table: GATTTable) -> Bool {
		table.notifyingCharacteristics.contains(state)
	}

	static func parse(_ data: [UInt8]) -> SmartTimerEvent? {
		guard data.count >= 4, data[0] == 0xFE, Int(data[1]) == data.count - 2 else { return nil }
		switch data[3] {
		case 1: return .ready
		case 2: return .handsOff
		case 3: return .running
		case 4:
			guard data.count >= 8 else { return nil }
			let fraction = Int(data[6]) | Int(data[7]) << 8
			return .stopped(milliseconds: Int(data[4]) * 60000 + Int(data[5]) * 1000 + fraction)
		case 5: return .reset
		case 6: return .handsOn
		default: return nil
		}
	}
}
