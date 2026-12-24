import Foundation

extension Duration {
	var timerText: String {
		let hundredths = components.seconds * 100 + components.attoseconds / 10_000_000_000_000_000
		return "\(hundredths / 100).\(String(format: "%02d", hundredths % 100))"
	}
}
