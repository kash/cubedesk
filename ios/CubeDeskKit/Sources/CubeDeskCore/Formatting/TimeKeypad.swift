import Foundation

public struct TimeKeypad: Hashable, Sendable {
	public var text = ""
	public var plusTwo = false
	public var dnf = false
	public var requirePeriod: Bool

	public init(requirePeriod: Bool = false) {
		self.requirePeriod = requirePeriod
	}

	public mutating func press(_ key: Character) {
		guard key == ":" || key == "." || ("0"..."9").contains(key) else { return }
		text.append(key)
	}

	public mutating func deleteLast() {
		if !text.isEmpty { text.removeLast() }
	}

	public mutating func clear() {
		self = TimeKeypad(requirePeriod: requirePeriod)
	}

	public var entry: EnteredTime? {
		if text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
			return dnf ? EnteredTime(seconds: 0, plusTwo: plusTwo, dnf: true) : nil
		}
		guard var entry = Self.parse(text, requirePeriod: requirePeriod) else { return nil }
		entry.plusTwo = entry.plusTwo || plusTwo
		entry.dnf = entry.dnf || dnf
		return entry.seconds > 0 || entry.dnf ? entry : nil
	}

	public var isInvalid: Bool {
		!text.isEmpty && Self.parse(text, requirePeriod: requirePeriod) == nil
	}

	public func preview(decimals: Int = 2) -> String {
		guard let entry else { return text.isEmpty ? TimeFormat.string(0, decimals: decimals) : text }
		if entry.seconds == 0 { return "DNF" }
		return TimeFormat.string(entry.seconds, decimals: decimals)
	}

	public static func parse(_ text: String, requirePeriod: Bool = false) -> EnteredTime? {
		let digits = text.trimmingCharacters(in: .whitespacesAndNewlines)
		let isPacked = (5...6).contains(digits.utf8.count) && digits.utf8.allSatisfy { (48...57).contains($0) }
		guard !requirePeriod, isPacked else {
			return EnteredTime.parse(text, requirePeriod: requirePeriod)
		}
		let minutes = digits.dropLast(4)
		let seconds = digits.suffix(4).prefix(2)
		return EnteredTime.parse("\(minutes):\(seconds).\(digits.suffix(2))")
	}
}
