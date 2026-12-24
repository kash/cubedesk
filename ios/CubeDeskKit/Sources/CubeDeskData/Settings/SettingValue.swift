import Foundation

enum SettingValue: Hashable, Sendable, Codable {
	case bool(Bool)
	case number(Double)
	case text(String)
	case null

	init(from decoder: any Decoder) throws {
		let container = try decoder.singleValueContainer()
		if container.decodeNil() {
			self = .null
		} else if let value = try? container.decode(Bool.self) {
			self = .bool(value)
		} else if let value = try? container.decode(Double.self) {
			self = .number(value)
		} else {
			self = .text(try container.decode(String.self))
		}
	}

	func encode(to encoder: any Encoder) throws {
		var container = encoder.singleValueContainer()
		switch self {
		case .bool(let value): try container.encode(value)
		case .number(let value): try container.encode(value)
		case .text(let value): try container.encode(value)
		case .null: try container.encodeNil()
		}
	}
}
