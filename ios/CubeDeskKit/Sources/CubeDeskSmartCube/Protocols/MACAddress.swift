import Foundation

public struct MACAddress: Hashable, Sendable, CustomStringConvertible {
	let bytes: [UInt8]

	init(bytes: [UInt8]) {
		self.bytes = bytes
	}

	public init?(_ text: String) {
		let hex = text.filter { !$0.isWhitespace && $0 != ":" && $0 != "-" }
		guard hex.utf8.count == 12, hex.allSatisfy({ $0.isASCII && $0.isHexDigit }) else { return nil }
		let digits = hex.compactMap(\.hexDigitValue)
		bytes = stride(from: 0, to: 12, by: 2).map { UInt8(digits[$0] * 16 + digits[$0 + 1]) }
	}

	init?(manufacturerData: [UInt8], payloadLimit: Int?) {
		let payload = manufacturerData.dropFirst(2).prefix(payloadLimit ?? .max)
		guard payload.count >= 6 else { return nil }
		bytes = payload.suffix(6).reversed()
	}

	public var description: String {
		bytes.map { String(format: "%02X", $0) }.joined(separator: ":")
	}

	public static func formatInput(_ text: String) -> String {
		let digits = Array(text.uppercased().filter { $0.isASCII && $0.isHexDigit }.prefix(12))
		return stride(from: 0, to: digits.count, by: 2)
			.map { String(digits[$0..<min($0 + 2, digits.count)]) }
			.joined(separator: ":")
	}
}
