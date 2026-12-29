import Foundation

public struct EnteredTime: Hashable, Sendable {
	public var seconds: Double
	public var plusTwo: Bool
	public var dnf: Bool

	public init(seconds: Double, plusTwo: Bool = false, dnf: Bool = false) {
		self.seconds = seconds
		self.plusTwo = plusTwo
		self.dnf = dnf
	}

	public static func parse(_ text: String, requirePeriod: Bool = false) -> EnteredTime? {
		var text = text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
		if text.contains("dnf") {
			return EnteredTime(seconds: 0, dnf: true)
		}

		let plusTwo = text.contains("+")
		if plusTwo {
			text = text.replacingOccurrences(of: "+2", with: "").replacingOccurrences(of: "+", with: "")
		}
		let hasPeriod = requirePeriod || text.contains(".")
		guard let seconds = seconds(from: text, hasPeriod: hasPeriod) else { return nil }
		return EnteredTime(seconds: seconds, plusTwo: plusTwo)
	}

	private static func seconds(from text: String, hasPeriod: Bool) -> Double? {
		let parts = text.split(separator: ":", omittingEmptySubsequences: false)
		guard (1...3).contains(parts.count), let last = parts.last else { return nil }
		guard parts.dropLast().allSatisfy({ isDigits($0, 1...2) }) else { return nil }
		guard isSecondsText(last, maxDigits: hasPeriod ? 2 : 4) else { return nil }

		let countsHundredths = !hasPeriod && parts.count == 1
		guard let lastValue = Double(last.hasSuffix(".") ? last.dropLast() : last) else { return nil }
		guard lastValue < (countsHundredths ? 6000 : 60) else { return nil }

		var total = lastValue
		if parts.count > 1 {
			guard let minutes = Double(parts[parts.count - 2]), minutes < 60 else { return nil }
			total += minutes * 60
		}
		if parts.count > 2, let hours = Double(parts[0]) {
			total += hours * 60 * 60
		}
		if countsHundredths { total /= 100 }

		let milliseconds = ((total * 10000).rounded() / 10).rounded(.down)
		return milliseconds / 1000
	}

	private static func isSecondsText(_ text: Substring, maxDigits: Int) -> Bool {
		let pieces = text.split(separator: ".", maxSplits: 1, omittingEmptySubsequences: false)
		guard isDigits(pieces[0], 1...maxDigits) else { return false }
		return pieces.count == 1 || isDigits(pieces[1], 0...4)
	}

	private static func isDigits(_ text: Substring, _ length: ClosedRange<Int>) -> Bool {
		length.contains(text.utf8.count) && text.utf8.allSatisfy { (48...57).contains($0) }
	}
}
