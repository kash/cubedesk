import Foundation
import Testing

enum GoldenFile {
	static func load(_ name: String) throws -> [String: Any] {
		let override = ProcessInfo.processInfo.environment["SMART_CUBE_GOLDEN_DIRECTORY"]
		let bundled = Bundle.module.url(forResource: name, withExtension: "json")
		let url = try #require(override.map { URL(filePath: $0).appending(path: "\(name).json") } ?? bundled)
		return try #require(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
	}
}

func string(_ value: Any?) throws -> String {
	try #require(value as? String)
}

extension [UInt8] {
	init(hex: String) {
		let digits = hex.compactMap(\.hexDigitValue)
		self = stride(from: 0, to: digits.count, by: 2).map { UInt8(digits[$0] * 16 + digits[$0 + 1]) }
	}

	var hex: String { map { String(format: "%02x", $0) }.joined() }
}
