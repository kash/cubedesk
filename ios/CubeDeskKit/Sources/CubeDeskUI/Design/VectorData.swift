import SwiftUI

extension Path {
	init(vectorData: String) {
		self.init()
		var scanner = Substring(vectorData)
		var current = CGPoint.zero

		func number() -> CGFloat? {
			scanner = scanner.drop { $0 == " " || $0 == "," }
			let digits = scanner.prefix { $0.isNumber || $0 == "." || $0 == "-" }
			scanner = scanner.dropFirst(digits.count)
			return Double(digits).map { CGFloat($0) }
		}

		func point() -> CGPoint? {
			guard let x = number(), let y = number() else { return nil }
			return CGPoint(x: x, y: y)
		}

		while let command = scanner.popFirst() {
			switch command {
			case "M":
				guard let next = point() else { return }
				current = next
				move(to: current)
			case "L":
				guard let next = point() else { return }
				current = next
				addLine(to: current)
			case "H":
				guard let x = number() else { return }
				current.x = x
				addLine(to: current)
			case "V":
				guard let y = number() else { return }
				current.y = y
				addLine(to: current)
			case "C":
				guard let first = point(), let second = point(), let next = point() else { return }
				current = next
				addCurve(to: current, control1: first, control2: second)
			case "Z":
				closeSubpath()
			default:
				continue
			}
		}
	}
}
