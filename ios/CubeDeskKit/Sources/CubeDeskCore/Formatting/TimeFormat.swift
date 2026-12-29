import Foundation

public enum TimeFormat {
	private static let daysPerMonth = 30.4167
	private static let longestTime = 1e14
	private static let droppedClockParts = [0, 1, 1, 2]

	public static func string(_ seconds: Double?, decimals: Int = 2) -> String {
		guard let seconds, seconds.isFinite else { return "-" }
		if seconds < 0 { return "DNF" }

		let decimals = max(0, min(decimals, 3))
		let scale = powerOfTen(decimals + 1)
		let ticks = roundedTicks(min(seconds, longestTime), scale: scale)
		let wholeSeconds = ticks / scale
		let secondsText = fractionalSeconds(ticks: ticks, scale: scale, decimals: decimals)

		let minutes = wholeSeconds / 60
		let hours = minutes / 60
		if hours == 0 {
			guard minutes > 0 else { return secondsText }
			return "\(minutes):\(padded(wholeSeconds % 60, secondsText))"
		}
		return longString(wholeSeconds: hours < 24 ? wholeSeconds : Int64(min(seconds, longestTime)))
	}

	public static func duration(_ seconds: Double, decimals: Int = 2) -> String {
		let text = string(seconds, decimals: decimals)
		return seconds >= 0 && !text.contains(":") && !text.contains(" ") ? text + "s" : text
	}

	private static func longString(wholeSeconds: Int64) -> String {
		let minutes = wholeSeconds / 60
		let hours = minutes / 60
		let days = hours / 24
		let months = Int64((Double(days) / daysPerMonth).rounded(.down))
		let years = months / 12

		var dateParts: [String] = []
		if years > 0 { dateParts.append("\(years)y") }
		if months > 0 { dateParts.append("\(months % 12)m") }
		if days > 0 {
			let day = Int(Double(days).truncatingRemainder(dividingBy: daysPerMonth))
			dateParts.append("\(day)d")
		}

		var clock = [
			"\(hours % 24)",
			padded(minutes % 60, "\(minutes % 60)"),
			padded(wholeSeconds % 60, "\(wholeSeconds % 60)"),
		]
		clock.removeLast(droppedClockParts[dateParts.count])
		return (dateParts + [clock.joined(separator: ":")]).joined(separator: " ")
	}

	private static func fractionalSeconds(ticks: Int64, scale: Int64, decimals: Int) -> String {
		let whole = ticks / scale % 60
		guard decimals > 0 else { return "\(whole)" }
		let fraction = String(ticks % scale / 10)
		let zeros = String(repeating: "0", count: decimals - fraction.count)
		return "\(whole).\(zeros)\(fraction)"
	}

	private static func padded(_ value: Int64, _ text: String) -> String {
		value < 10 ? "0" + text : text
	}

	private static func roundedTicks(_ seconds: Double, scale: Int64) -> Int64 {
		let factor = Double(scale)
		let product = seconds * factor
		let error = (-product).addingProduct(seconds, factor)
		let whole = product.rounded(.down)
		let fraction = product - whole
		let roundsUp = fraction > 0.5 || (fraction == 0.5 && error >= 0)
		return Int64(whole) + (roundsUp ? 1 : 0)
	}

	private static func powerOfTen(_ exponent: Int) -> Int64 {
		(0..<exponent).reduce(1) { value, _ in value * 10 }
	}
}
